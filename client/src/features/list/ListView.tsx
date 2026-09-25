import {
  daysUntil,
  formatDate,
  PRIORITY_LABELS,
  STATUS_LABELS,
  type Label,
  type Project,
  type Task,
  type TaskSortField,
} from '@taskmaster/shared';
import { ArrowDown, ArrowUp, ArrowUpDown, ListTodo } from 'lucide-react';
import { LabelChip, PriorityIcon, StatusIcon } from '@/components/TaskIcons';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { useShell } from '@/components/layout/AppShell';
import { TaskFilterBar } from '@/features/tasks/TaskFilterBar';
import { useTasks } from '@/hooks/queries';
import { useTaskDrawer } from '@/hooks/useTaskDrawer';
import { useTaskFilters } from '@/hooks/useTaskFilters';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/relative';

const COLUMNS: { key: TaskSortField | null; label: string; className?: string }[] = [
  { key: 'title', label: 'Task' },
  { key: 'status', label: 'Status', className: 'w-36' },
  { key: 'priority', label: 'Priority', className: 'w-28' },
  { key: null, label: 'Assignee', className: 'w-40 hidden lg:table-cell' },
  { key: null, label: 'Labels', className: 'w-44 hidden xl:table-cell' },
  { key: 'dueDate', label: 'Due', className: 'w-28' },
  { key: 'updatedAt', label: 'Updated', className: 'w-24 hidden md:table-cell' },
];

const defaultDir = (key: TaskSortField): 'asc' | 'desc' =>
  key === 'title' || key === 'dueDate' || key === 'status' ? 'asc' : 'desc';

export function ListView({ project }: { project: Project }) {
  const { filters, setFilters, clear, activeCount } = useTaskFilters();
  const {
    data: tasks,
    isPending,
    isError,
    refetch,
    isPlaceholderData,
  } = useTasks(project.id, filters);
  const drawer = useTaskDrawer();
  const { openCreateTask } = useShell();

  const sortBy = (key: TaskSortField) => {
    const dir =
      filters.sort === key
        ? (filters.dir ?? defaultDir(key)) === 'asc'
          ? 'desc'
          : 'asc'
        : defaultDir(key);
    setFilters({ sort: key, dir });
  };

  return (
    <div className="px-4 pb-8 sm:px-6">
      <TaskFilterBar
        filters={filters}
        onChange={setFilters}
        onClear={clear}
        activeCount={activeCount}
        project={project}
        resultCount={tasks?.length}
      />
      <div
        className={cn(
          'mt-3 overflow-hidden rounded-xl border border-line bg-surface transition-opacity',
          isPlaceholderData && 'opacity-70',
        )}
      >
        {isError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : isPending ? (
          <div className="divide-y divide-line">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3">
                <Skeleton className="h-4 w-14" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="hidden h-4 w-24 sm:block" />
              </div>
            ))}
          </div>
        ) : tasks.length === 0 ? (
          <EmptyState
            icon={ListTodo}
            title={activeCount ? 'No tasks match these filters' : 'No tasks yet'}
            description={
              activeCount
                ? 'Try removing a filter or searching for something else.'
                : 'Create the first task for this project.'
            }
            action={
              activeCount ? (
                <Button variant="outline" size="sm" onClick={clear}>
                  Clear filters
                </Button>
              ) : (
                <Button size="sm" onClick={() => openCreateTask({ projectId: project.id })}>
                  New task
                </Button>
              )
            }
          />
        ) : (
          <>
            <table className="hidden w-full table-fixed text-sm sm:table">
              <thead className="border-b border-line bg-subtle/60 text-left text-xs text-fg-muted">
                <tr>
                  {COLUMNS.map((c) => (
                    <th
                      key={c.label}
                      scope="col"
                      className={cn('px-3 py-2 font-medium first:pl-4', c.className)}
                      aria-sort={
                        c.key && filters.sort === c.key
                          ? filters.dir === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : undefined
                      }
                    >
                      {c.key ? (
                        <button
                          onClick={() => sortBy(c.key!)}
                          className="inline-flex items-center gap-1 rounded hover:text-fg"
                        >
                          {c.label}
                          {filters.sort === c.key ? (
                            (filters.dir ?? defaultDir(c.key)) === 'asc' ? (
                              <ArrowUp className="h-3 w-3" aria-hidden />
                            ) : (
                              <ArrowDown className="h-3 w-3" aria-hidden />
                            )
                          ) : (
                            <ArrowUpDown className="h-3 w-3 opacity-40" aria-hidden />
                          )}
                        </button>
                      ) : (
                        c.label
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {tasks.map((t) => (
                  <Row
                    key={t.id}
                    task={t}
                    labels={project.labels}
                    onOpen={() => drawer.open(t.id)}
                  />
                ))}
              </tbody>
            </table>
            <ul className="divide-y divide-line sm:hidden">
              {tasks.map((t) => (
                <MobileRow key={t.id} task={t} onOpen={() => drawer.open(t.id)} />
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

function DueCell({ task }: { task: Task }) {
  if (!task.dueDate) return <span className="text-fg-subtle">—</span>;
  const overdue = task.status !== 'done' && daysUntil(task.dueDate) < 0;
  return (
    <span className={cn('whitespace-nowrap tabular-nums', overdue && 'font-medium text-danger')}>
      {formatDate(task.dueDate)}
    </span>
  );
}

function Row({ task, labels, onOpen }: { task: Task; labels: Label[]; onOpen: () => void }) {
  const taskLabels = labels.filter((l) => task.labels.includes(l.id));
  return (
    <tr className="cursor-pointer transition-colors hover:bg-subtle/60" onClick={onOpen}>
      <td className="truncate py-2.5 pl-4 pr-3">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
          className="flex w-full min-w-0 items-baseline gap-2.5 text-left"
        >
          <span className="w-14 shrink-0 text-xs tabular-nums text-fg-subtle">{task.key}</span>
          <span className={cn('truncate font-medium', task.status === 'done' && 'text-fg-muted')}>
            {task.title}
          </span>
        </button>
      </td>
      <td className="px-3 py-2.5">
        <span className="inline-flex items-center gap-2 text-fg-muted">
          <StatusIcon status={task.status} /> {STATUS_LABELS[task.status]}
        </span>
      </td>
      <td className="px-3 py-2.5">
        <span className="inline-flex items-center gap-2 text-fg-muted">
          <PriorityIcon priority={task.priority} /> {PRIORITY_LABELS[task.priority]}
        </span>
      </td>
      <td className="hidden px-3 py-2.5 lg:table-cell">
        <span className="inline-flex min-w-0 items-center gap-2">
          <Avatar user={task.assignee} size="xs" />
          <span className={cn('truncate', !task.assignee && 'text-fg-subtle')}>
            {task.assignee?.name ?? 'Unassigned'}
          </span>
        </span>
      </td>
      <td className="hidden px-3 py-2.5 xl:table-cell">
        <div className="flex gap-1 overflow-hidden">
          {taskLabels.slice(0, 2).map((l) => (
            <LabelChip key={l.id} label={l} />
          ))}
          {taskLabels.length > 2 && (
            <span className="text-[11px] text-fg-subtle">+{taskLabels.length - 2}</span>
          )}
        </div>
      </td>
      <td className="px-3 py-2.5">
        <DueCell task={task} />
      </td>
      <td className="hidden whitespace-nowrap px-3 py-2.5 text-fg-subtle md:table-cell">
        {timeAgo(task.updatedAt)}
      </td>
    </tr>
  );
}

function MobileRow({ task, onOpen }: { task: Task; onOpen: () => void }) {
  return (
    <li>
      <button
        onClick={onOpen}
        className="flex w-full items-start gap-3 px-4 py-3 text-left active:bg-subtle"
      >
        <StatusIcon status={task.status} className="mt-1" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">{task.title}</span>
          <span className="mt-1 flex items-center gap-2 text-xs text-fg-subtle">
            <span className="tabular-nums">{task.key}</span>
            <PriorityIcon priority={task.priority} />
            <DueCell task={task} />
          </span>
        </span>
        <Avatar user={task.assignee} size="sm" />
      </button>
    </li>
  );
}
