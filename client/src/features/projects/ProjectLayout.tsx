import { BarChart3, Columns3, List, Settings } from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';
import { NavLink, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { FullPageSpinner } from '@/components/FullPageSpinner';
import { AvatarStack } from '@/components/ui/Avatar';
import { ErrorState, Skeleton } from '@/components/ui/Feedback';
import { ApiError } from '@/data';
import { BoardView } from '@/features/board/BoardView';
import { ListView } from '@/features/list/ListView';
import { useProject } from '@/hooks/queries';
import { cn } from '@/lib/cn';
import { ProjectSettings } from './ProjectSettings';

const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'));

export const LAST_PROJECT_KEY = 'tm-last-project';

const tabs = [
  { to: 'board', label: 'Board', icon: Columns3 },
  { to: 'list', label: 'List', icon: List },
  { to: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { to: 'settings', label: 'Settings', icon: Settings },
];

export function ProjectLayout() {
  const { projectId = '' } = useParams();
  const { data: project, isPending, isError, error, refetch } = useProject(projectId);

  useEffect(() => {
    try {
      if (project) localStorage.setItem(LAST_PROJECT_KEY, project.id);
    } catch {
      /* ignore */
    }
  }, [project]);

  if (isError) {
    const status = error instanceof ApiError ? error.status : 0;
    return (
      <ErrorState
        message={
          status === 403
            ? 'You are not a member of this project. Ask an owner to add you.'
            : status === 404
              ? 'This project does not exist or has been deleted.'
              : error.message
        }
        onRetry={status === 403 || status === 404 ? undefined : () => void refetch()}
      />
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="px-4 pt-5 sm:px-6">
        {isPending ? (
          <Skeleton className="h-7 w-56" />
        ) : (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span
              className="h-3.5 w-3.5 rounded"
              style={{ backgroundColor: project.color }}
              aria-hidden
            />
            <h1 className="text-xl font-semibold tracking-tight">{project.name}</h1>
            <span className="rounded border border-line px-1.5 text-[11px] font-medium text-fg-muted">
              {project.key}
            </span>
            <span className="rounded-full bg-subtle px-2 py-0.5 text-[11px] capitalize text-fg-muted">
              {project.myRole}
            </span>
            <div className="ml-auto hidden sm:block">
              <AvatarStack users={project.members.map((m) => m.user)} max={5} />
            </div>
          </div>
        )}
        <nav
          aria-label="Project views"
          className="-mb-px mt-3 flex gap-1 overflow-x-auto border-b border-line scrollbar-thin"
        >
          {tabs.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={`/p/${projectId}/${to}`}
              className={({ isActive }) =>
                cn(
                  'inline-flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2 text-sm transition-colors',
                  isActive
                    ? 'border-accent font-medium text-fg'
                    : 'border-transparent text-fg-muted hover:text-fg',
                )
              }
            >
              <Icon className="h-4 w-4" aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
      <div className="min-h-0 flex-1 pt-4">
        {isPending ? (
          <FullPageSpinner />
        ) : (
          <Routes>
            <Route path="board" element={<BoardView project={project} />} />
            <Route path="list" element={<ListView project={project} />} />
            <Route
              path="dashboard"
              element={
                <Suspense fallback={<FullPageSpinner />}>
                  <DashboardPage project={project} />
                </Suspense>
              }
            />
            <Route path="settings" element={<ProjectSettings project={project} />} />
            <Route path="*" element={<Navigate to={`/p/${projectId}/board`} replace />} />
          </Routes>
        )}
      </div>
    </div>
  );
}
