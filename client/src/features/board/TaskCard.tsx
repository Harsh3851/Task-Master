import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { daysUntil, PRIORITY_LABELS, type Label, type Task } from '@taskmaster/shared';
import { CalendarDays, CheckSquare, MessageSquare } from 'lucide-react';
import { forwardRef, memo, type HTMLAttributes } from 'react';
import { LabelChip, PriorityIcon } from '@/components/TaskIcons';
import { Avatar } from '@/components/ui/Avatar';
import { cn } from '@/lib/cn';
import { dueLabel } from '@/lib/relative';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  task: Task;
  labels: Label[];
  dragging?: boolean;
  overlay?: boolean;
}

/** Presentational task card (used in columns and as the drag overlay). */
export const TaskCardView = memo(
  forwardRef<HTMLDivElement, CardProps>(function TaskCardView(
    { task, labels, dragging, overlay, className, ...rest },
    ref,
  ) {
    const taskLabels = labels.filter((l) => task.labels.includes(l.id));
    const doneItems = task.checklist.filter((c) => c.done).length;
    const dueIn = task.dueDate ? daysUntil(task.dueDate) : null;
    const overdue = task.status !== 'done' && dueIn !== null && dueIn < 0;
    const soon = task.status !== 'done' && dueIn !== null && dueIn >= 0 && dueIn <= 1;

    return (
      <div
        ref={ref}
        className={cn(
          'group relative cursor-pointer select-none rounded-lg border border-line bg-surface p-3 text-left shadow-card transition-[box-shadow,border-color,opacity] duration-150',
          'hover:border-line-strong hover:shadow-md',
          dragging && 'opacity-40',
          overlay && 'rotate-[1.5deg] cursor-grabbing border-accent/50 shadow-pop',
          className,
        )}
        {...rest}
      >
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium tabular-nums text-fg-subtle">{task.key}</span>
          <Avatar user={task.assignee} size="xs" />
        </div>
        <p
          className={cn(
            'line-clamp-3 text-[13px] font-medium leading-5 text-fg',
            task.status === 'done' && 'text-fg-muted',
          )}
        >
          {task.title}
        </p>
        {taskLabels.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {taskLabels.slice(0, 3).map((l) => (
              <LabelChip key={l.id} label={l} />
            ))}
            {taskLabels.length > 3 && (
              <span className="text-[11px] text-fg-subtle">+{taskLabels.length - 3}</span>
            )}
          </div>
        )}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 whitespace-nowrap text-[11px] text-fg-subtle">
          <span title={`${PRIORITY_LABELS[task.priority]} priority`}>
            <PriorityIcon priority={task.priority} />
          </span>
          {task.dueDate && (
            <span
              className={cn(
                'inline-flex items-center gap-1 tabular-nums',
                overdue && 'font-medium text-danger',
                soon && 'text-warning',
              )}
              title={overdue ? 'Overdue' : 'Due date'}
            >
              <CalendarDays className="h-3 w-3" aria-hidden />
              {dueLabel(task.dueDate)}
            </span>
          )}
          {task.checklist.length > 0 && (
            <span
              className={cn(
                'inline-flex items-center gap-1 tabular-nums',
                doneItems === task.checklist.length && 'text-success',
              )}
            >
              <CheckSquare className="h-3 w-3" aria-hidden />
              {doneItems}/{task.checklist.length}
            </span>
          )}
          {task.commentCount > 0 && (
            <span
              className="inline-flex items-center gap-1 tabular-nums"
              aria-label={`${task.commentCount} comments`}
            >
              <MessageSquare className="h-3 w-3" aria-hidden />
              {task.commentCount}
            </span>
          )}
          {task.estimate !== null && (
            <span
              className="ml-auto rounded bg-subtle px-1.5 py-px font-medium tabular-nums text-fg-muted"
              title="Estimate (points)"
            >
              {task.estimate}
            </span>
          )}
        </div>
      </div>
    );
  }),
);

/** Draggable card: mouse, touch and keyboard (Space to pick up, arrows, Space to drop). */
export function SortableTaskCard({
  task,
  labels,
  onOpen,
}: {
  task: Task;
  labels: Label[];
  onOpen: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { status: task.status },
  });
  return (
    <TaskCardView
      ref={setNodeRef}
      task={task}
      labels={labels}
      dragging={isDragging}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-task-id={task.id}
      {...attributes}
      {...listeners}
      aria-label={`${task.key}: ${task.title}`}
      onClick={() => onOpen(task.id)}
      onKeyDown={(e) => {
        listeners?.onKeyDown?.(e);
        if (e.key === 'Enter' && !e.defaultPrevented) onOpen(task.id);
      }}
    />
  );
}
