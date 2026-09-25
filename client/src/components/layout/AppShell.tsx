import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Outlet, useMatch, useNavigate } from 'react-router-dom';
import type { TaskStatus } from '@taskmaster/shared';
import { DemoBanner } from '@/components/DemoBanner';
import { CreateTaskDialog } from '@/features/tasks/CreateTaskDialog';
import { TaskDrawer } from '@/features/tasks/TaskDrawer';
import { NewProjectDialog } from '@/features/projects/NewProjectDialog';
import { useHotkeys } from '@/hooks/useHotkeys';
import { useProjects } from '@/hooks/queries';
import { ShortcutsDialog } from './ShortcutsDialog';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

interface CreateTaskDefaults {
  projectId?: string;
  status?: TaskStatus;
}

interface ShellContextValue {
  openCreateTask: (defaults?: CreateTaskDefaults) => void;
  openNewProject: () => void;
  openShortcuts: () => void;
}

const ShellContext = createContext<ShellContextValue | null>(null);

export function useShell() {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error('useShell must be used inside AppShell');
  return ctx;
}

export function AppShell({ children }: { children?: ReactNode }) {
  const navigate = useNavigate();
  const projectMatch = useMatch('/p/:projectId/*');
  const currentProjectId = projectMatch?.params.projectId;
  const { data: projects } = useProjects();

  const [createTask, setCreateTask] = useState<CreateTaskDefaults | null>(null);
  const [newProject, setNewProject] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  const openCreateTask = useCallback(
    (defaults: CreateTaskDefaults = {}) =>
      setCreateTask({
        projectId: defaults.projectId ?? currentProjectId ?? projects?.[0]?.id,
        status: defaults.status,
      }),
    [currentProjectId, projects],
  );

  useHotkeys({
    c: () => openCreateTask(),
    '/': () => {
      const search = document.getElementById('task-search');
      if (search) search.focus();
      else navigate(currentProjectId ? `/p/${currentProjectId}/list` : '/my-tasks');
      if (!search) setTimeout(() => document.getElementById('task-search')?.focus(), 150);
    },
    '?': () => setShortcuts(true),
    b: () => currentProjectId && navigate(`/p/${currentProjectId}/board`),
    l: () => currentProjectId && navigate(`/p/${currentProjectId}/list`),
    d: () => currentProjectId && navigate(`/p/${currentProjectId}/dashboard`),
    m: () => navigate('/my-tasks'),
  });

  const ctx = useMemo<ShellContextValue>(
    () => ({
      openCreateTask,
      openNewProject: () => setNewProject(true),
      openShortcuts: () => setShortcuts(true),
    }),
    [openCreateTask],
  );

  return (
    <ShellContext.Provider value={ctx}>
      <div className="flex h-full flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-md bg-surface px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          Skip to content
        </a>
        <DemoBanner />
        <div className="flex min-h-0 flex-1">
          <Sidebar open={navOpen} onOpenChange={setNavOpen} />
          <div className="flex min-w-0 flex-1 flex-col">
            <Topbar onMenu={() => setNavOpen(true)} />
            <main id="main" className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
              {children ?? <Outlet />}
            </main>
          </div>
        </div>
      </div>
      <CreateTaskDialog
        open={createTask !== null}
        defaults={createTask ?? {}}
        onOpenChange={(open) => !open && setCreateTask(null)}
      />
      <NewProjectDialog open={newProject} onOpenChange={setNewProject} />
      <ShortcutsDialog open={shortcuts} onOpenChange={setShortcuts} />
      <TaskDrawer />
    </ShellContext.Provider>
  );
}
