import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  orderBetween,
  STATUS_LABELS,
  TASK_STATUSES,
  type Project,
  type Task,
  type TaskStatus,
} from '@taskmaster/shared';
import { Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useShell } from '@/components/layout/AppShell';
import { StatusIcon } from '@/components/TaskIcons';
import { ErrorState, Skeleton } from '@/components/ui/Feedback';
import { TaskFilterBar } from '@/features/tasks/TaskFilterBar';
import { useMoveTask, useTasks } from '@/hooks/queries';
import { useTaskDrawer } from '@/hooks/useTaskDrawer';
import { useTaskFilters } from '@/hooks/useTaskFilters';
import { cn } from '@/lib/cn';
import { SortableTaskCard, TaskCardView } from './TaskCard';

type Columns = Record<TaskStatus, string[]>;
const COLUMN_PREFIX = 'column:';

function group(tasks: Task[]): Columns {
  const cols = Object.fromEntries(TASK_STATUSES.map((s) => [s, [] as Task[]])) as Record<
    TaskStatus,
    Task[]
  >;
  for (const t of tasks) cols[t.status].push(t);
  return Object.fromEntries(
    TASK_STATUSES.map((s) => [s, cols[s].sort((a, b) => a.order - b.order).map((t) => t.id)]),
  ) as Columns;
}

export function BoardView({ project }: { project: Project }) {
  const { filters, setFilters, clear, activeCount } = useTaskFilters();
  const boardFilters = useMemo(
    () => ({ ...filters, status: undefined, sort: undefined, dir: undefined }),
    [filters],
  );
  const { data: tasks, isPending, isError, refetch } = useTasks(project.id, boardFilters);
  const move = useMoveTask();
  const drawer = useTaskDrawer();
  const { openCreateTask } = useShell();

  const [columns, setColumns] = useState<Columns>(() => group(tasks ?? []));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [originStatus, setOriginStatus] = useState<TaskStatus | null>(null);

  // Server state is the source of truth whenever nothing is being dragged.
  useEffect(() => {
    if (!activeId) setColumns(group(tasks ?? []));
  }, [tasks, activeId]);

  const byId = useMemo(() => new Map((tasks ?? []).map((t) => [t.id, t])), [tasks]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  );

  const findColumn = (id: string): TaskStatus | undefined => {
    if (id.startsWith(COLUMN_PREFIX)) return id.slice(COLUMN_PREFIX.length) as TaskStatus;
    return TASK_STATUSES.find((s) => columns[s].includes(id));
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    setActiveId(String(active.id));
    setOriginStatus(findColumn(String(active.id)) ?? null);
  };

  // Moving across columns while dragging so the placeholder follows the pointer.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const from = findColumn(String(active.id));
    const to = findColumn(String(over.id));
    if (!from || !to || from === to) return;
    setColumns((cols) => {
      const overIndex = cols[to].indexOf(String(over.id));
      const index = overIndex >= 0 ? overIndex : cols[to].length;
      return {
        ...cols,
        [from]: cols[from].filter((id) => id !== active.id),
        [to]: [...cols[to].slice(0, index), String(active.id), ...cols[to].slice(index)],
      };
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const id = String(active.id);
    const status = over ? findColumn(String(over.id)) : undefined;
    const task = byId.get(id);
    setActiveId(null);
    if (!over || !status || !task) return setColumns(group(tasks ?? []));

    let column = columns[status];
    const from = column.indexOf(id);
    const overIndex = column.indexOf(String(over.id));
    if (from >= 0 && overIndex >= 0 && from !== overIndex)
      column = arrayMove(column, from, overIndex);
    const index = column.indexOf(id);
    setColumns((cols) => ({ ...cols, [status]: column }));

    const prevId = column[index - 1] ?? null;
    const nextId = column[index + 1] ?? null;
    const prev = prevId ? byId.get(prevId) : undefined;
    const next = nextId ? byId.get(nextId) : undefined;

    // Nothing changed: same column and same neighbours.
    const original = group(tasks ?? [])[task.status];
    const oi = original.indexOf(id);
    if (
      originStatus === status &&
      original[oi - 1] === (prevId ?? undefined) &&
      original[oi + 1] === (nextId ?? undefined)
    ) {
      return;
    }
    move.mutate({ task, status, prevId, nextId, order: orderBetween(prev?.order, next?.order) });
  };

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${byId.get(String(active.id))?.key ?? 'task'}.`,
    onDragOver: ({ over }) =>
      over ? `Over ${STATUS_LABELS[findColumn(String(over.id)) ?? 'todo']}.` : 'Not over a column.',
    onDragEnd: ({ over }) =>
      over ? `Dropped in ${STATUS_LABELS[findColumn(String(over.id)) ?? 'todo']}.` : 'Dropped.',
    onDragCancel: () => 'Move cancelled.',
  };

  const active = activeId ? byId.get(activeId) : undefined;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="px-4 pb-3 sm:px-6">
        <TaskFilterBar
          filters={filters}
          onChange={setFilters}
          onClear={clear}
          activeCount={activeCount}
          project={project}
          hideStatus
          resultCount={tasks?.length}
        />
      </div>
      {isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDragEnd={onDragEnd}
          onDragCancel={() => {
            setActiveId(null);
            setColumns(group(tasks ?? []));
          }}
          accessibility={{ announcements }}
        >
          <div
            className="flex min-h-0 flex-1 snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 scrollbar-thin sm:px-6"
            data-testid="board"
          >
            {TASK_STATUSES.map((status) => (
              <BoardColumn
                key={status}
                status={status}
                ids={columns[status]}
                loading={isPending}
                onAdd={() => openCreateTask({ projectId: project.id, status })}
              >
                {columns[status].map((id) => {
                  const t = byId.get(id);
                  return t ? (
                    <SortableTaskCard
                      key={id}
                      task={t}
                      labels={project.labels}
                      onOpen={drawer.open}
                    />
                  ) : null;
                })}
              </BoardColumn>
            ))}
          </div>
          <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }}>
            {active ? <TaskCardView task={active} labels={project.labels} overlay /> : null}
          </DragOverlay>
        </DndContext>
      )}
    </div>
  );
}

function BoardColumn({
  status,
  ids,
  loading,
  onAdd,
  children,
}: {
  status: TaskStatus;
  ids: string[];
  loading: boolean;
  onAdd: () => void;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `${COLUMN_PREFIX}${status}` });
  return (
    <section
      aria-label={`${STATUS_LABELS[status]} column`}
      data-status={status}
      className="flex w-[82vw] max-w-[300px] shrink-0 snap-start flex-col rounded-xl bg-subtle/70 sm:w-[272px] xl:w-auto xl:min-w-[212px] xl:max-w-[360px] xl:flex-1 xl:shrink"
    >
      <header className="flex items-center gap-2 px-3 pb-2 pt-3">
        <StatusIcon status={status} />
        <h2 className="text-[13px] font-semibold">{STATUS_LABELS[status]}</h2>
        <span className="text-xs tabular-nums text-fg-subtle">{loading ? '' : ids.length}</span>
        <button
          onClick={onAdd}
          className="ml-auto rounded-md p-1 text-fg-subtle hover:bg-muted hover:text-fg"
          aria-label={`Add task to ${STATUS_LABELS[status]}`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </header>
      <SortableContext id={status} items={ids} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={cn(
            'flex min-h-[120px] flex-1 flex-col gap-2 overflow-y-auto rounded-b-xl px-2 pb-2 scrollbar-thin transition-colors',
            isOver && 'bg-accent/5',
          )}
        >
          {loading ? (
            Array.from({ length: status === 'done' ? 2 : 3 }, (_, i) => (
              <Skeleton key={i} className="h-[92px] rounded-lg" />
            ))
          ) : ids.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-line-strong/70 p-4 text-center text-xs text-fg-subtle">
              Drop tasks here
            </div>
          ) : (
            children
          )}
        </div>
      </SortableContext>
    </section>
  );
}
