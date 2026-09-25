import * as RD from '@radix-ui/react-dialog';
import { CheckSquare, Keyboard, Plus, X } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { Logo } from '@/components/Logo';
import { Kbd, Skeleton } from '@/components/ui/Feedback';
import { useProjects } from '@/hooks/queries';
import { cn } from '@/lib/cn';
import { useShell } from './AppShell';

const navItem = ({ isActive }: { isActive: boolean }) =>
  cn(
    'group flex h-8 items-center gap-2.5 rounded-md px-2 text-sm transition-colors',
    isActive ? 'bg-muted font-medium text-fg' : 'text-fg-muted hover:bg-subtle hover:text-fg',
  );

function SidebarContent() {
  const { data: projects, isPending } = useProjects();
  const { openNewProject, openShortcuts } = useShell();
  const { pathname } = useLocation();

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center px-4">
        <Logo />
      </div>
      <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-2 py-2 scrollbar-thin">
        <div className="space-y-0.5">
          <NavLink to="/my-tasks" className={navItem}>
            <CheckSquare className="h-4 w-4" aria-hidden />
            My tasks
          </NavLink>
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between px-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-fg-subtle">
              Projects
            </span>
            <button
              onClick={openNewProject}
              className="rounded p-1 text-fg-subtle hover:bg-subtle hover:text-fg"
              aria-label="New project"
              title="New project"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">
            {isPending &&
              Array.from({ length: 2 }, (_, i) => <Skeleton key={i} className="mx-2 my-1.5 h-5" />)}
            {projects?.map((p) => {
              const active = pathname.startsWith(`/p/${p.id}/`);
              return (
                <Link
                  key={p.id}
                  to={`/p/${p.id}/board`}
                  aria-current={active ? 'page' : undefined}
                  className={navItem({ isActive: active })}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                    style={{ backgroundColor: p.color }}
                    aria-hidden
                  />
                  <span className="truncate">{p.name}</span>
                  <span
                    className="ml-auto text-xs tabular-nums text-fg-subtle"
                    aria-label={`${p.openTaskCount} open tasks`}
                  >
                    {p.openTaskCount}
                  </span>
                </Link>
              );
            })}
            {projects?.length === 0 && (
              <p className="px-2 py-1 text-xs text-fg-subtle">No projects yet.</p>
            )}
          </div>
        </div>
      </nav>
      <div className="border-t border-line p-2">
        <button
          onClick={openShortcuts}
          className="flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-sm text-fg-muted hover:bg-subtle hover:text-fg"
        >
          <Keyboard className="h-4 w-4" aria-hidden />
          Keyboard shortcuts
          <span className="ml-auto">
            <Kbd>?</Kbd>
          </span>
        </button>
      </div>
    </div>
  );
}

/** Persistent sidebar on large screens, slide-over drawer on small screens. */
export function Sidebar({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const location = useLocation();
  useEffect(() => onOpenChange(false), [location.pathname, onOpenChange]);

  return (
    <>
      <aside className="hidden w-56 shrink-0 border-r border-line bg-surface lg:block">
        <SidebarContent />
      </aside>
      <RD.Root open={open} onOpenChange={onOpenChange}>
        <RD.Portal>
          <RD.Overlay className="fixed inset-0 z-40 bg-slate-950/40 data-[state=open]:animate-fade-in lg:hidden" />
          <RD.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-50 w-[272px] max-w-[85vw] border-r border-line bg-surface shadow-pop data-[state=open]:animate-fade-in lg:hidden"
          >
            <RD.Title className="sr-only">Navigation</RD.Title>
            <RD.Close
              className="absolute right-3 top-3.5 rounded-md p-1.5 text-fg-subtle hover:bg-subtle"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </RD.Close>
            <SidebarContent />
          </RD.Content>
        </RD.Portal>
      </RD.Root>
    </>
  );
}
