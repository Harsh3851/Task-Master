import { daysUntil, STATUS_LABELS, type TaskWithProject } from '@taskmaster/shared';
import { CheckCircle2, Inbox } from 'lucide-react';
import { useMemo } from 'react';
import { PriorityIcon, StatusIcon } from '@/components/TaskIcons';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { TaskFilterBar } from '@/features/tasks/TaskFilterBar';
import { useMyTasks, useUpdateTask } from '@/hooks/queries';
import { useTaskDrawer } from '@/hooks/useTaskDrawer';
import { useTaskFilters } from '@/hooks/useTaskFilters';
import { cn } from '@/lib/cn';
import { dueLabel } from '@/lib/relative';

type Group = { key: string; title: string; tasks: TaskWithProject[] };

function groupTasks(tasks: TaskWithProject[]): Group[] {
  const groups: Record<string, Group> = {
    overdue: { key: 'overdue', title: 'Overdue', tasks: [] },
    week: { key: 'week', title: 'Due this week', tasks: [] },
    later: { key: 'later', title: 'Later', tasks: [] },
    none: { key: 'none', title: 'No due date', tasks: [] },
    done: { key: 'done', title: 'Completed', tasks: [] },
  };
  for (const t of tasks) {
    if (t.status === 'done') groups.done.tasks.push(t);
    else if (!t.dueDate) groups.none.tasks.push(t);
    else {
      const d = daysUntil(t.dueDate);
      groups[d < 0 ? 'overdue' : d <= 6 ? 'week' : 'later'].tasks.push(t);
    }
  }
  return Object.values(groups).filter((g) => g.tasks.length);
}

export function MyTasksPage() {
  const { filters, setFilters, clear, activeCount } = useTaskFilters();
  const { data, isPending, isError, refetch } = useMyTasks(filters);
  const groups = useMemo(() => groupTasks(data ?? []), [data]);
  const drawer = useTaskDrawer();
  const update = useUpdateTask();

  return (
    <div className="mx-auto max-w-5xl px-4 pb-12 pt-5 sm:px-6">
      <h1 className="text-xl font-semibold tracking-tight">My tasks</h1>
      <p className="mt-1 text-sm text-fg-muted">Everything assigned to you across all projects.</p>
      <div className="mt-5">
        <TaskFilterBar
          filters={filters}
          onChange={setFilters}
          onClear={clear}
          activeCount={activeCount}
          resultCount={data?.length}
        />
      </div>
      <div className="mt-4 space-y-6">
        {isError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : isPending ? (
          Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)
        ) : groups.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface">
            <EmptyState
              icon={Inbox}
              title={activeCount ? 'No tasks match these filters' : 'Nothing assigned to you'}
              description={
                activeCount
                  ? 'Try clearing the filters.'
                  : 'Tasks assigned to you in any project will show up here.'
              }
              action={
                activeCount ? (
                  <Button size="sm" variant="outline" onClick={clear}>
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          groups.map((g) => (
            <section key={g.key} aria-labelledby={`group-${g.key}`}>
              <h2
                id={`group-${g.key}`}
                className={cn(
                  'mb-2 flex items-center gap-2 text-[13px] font-semibold',
                  g.key === 'overdue' && 'text-danger',
                )}
              >
                {g.title}
                <span className="font-normal tabular-nums text-fg-subtle">{g.tasks.length}</span>
              </h2>
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                {g.tasks.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center gap-3 px-3 py-2.5 hover:bg-subtle/60 sm:px-4"
                  >
                    <button
                      onClick={() =>
                        update.mutate({
                          task: t,
                          patch: { status: t.status === 'done' ? 'todo' : 'done' },
                          optimistic: { status: t.status === 'done' ? 'todo' : 'done' },
                        })
                      }
                      className="rounded-full p-0.5 hover:bg-muted"
                      aria-label={t.status === 'done' ? `Reopen ${t.key}` : `Mark ${t.key} as done`}
                      title={t.status === 'done' ? 'Reopen' : 'Mark as done'}
                    >
                      {t.status === 'done' ? (
                        <CheckCircle2 className="h-4 w-4 text-success" />
                      ) : (
                        <StatusIcon status={t.status} className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      onClick={() => drawer.open(t.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className={cn(
                          'min-w-0 flex-1 truncate text-sm',
                          t.status === 'done' && 'text-fg-subtle line-through',
                        )}
                      >
                        {t.title}
                      </span>
                      <span className="hidden items-center gap-1.5 text-xs text-fg-muted md:inline-flex">
                        <span
                          className="h-2 w-2 rounded-[2px]"
                          style={{ backgroundColor: t.project.color }}
                          aria-hidden
                        />
                        {t.key}
                      </span>
                      <span className="hidden text-xs text-fg-subtle sm:inline">
                        {STATUS_LABELS[t.status]}
                      </span>
                      <PriorityIcon priority={t.priority} />
                      <span
                        className={cn(
                          'w-20 text-right text-xs tabular-nums text-fg-muted',
                          g.key === 'overdue' && 'text-danger',
                        )}
                      >
                        {t.dueDate ? dueLabel(t.dueDate) : ''}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
