import {
  formatDate,
  formatDateTime,
  PRIORITY_LABELS,
  STATUS_LABELS,
  type Activity,
  type ActivityChange,
  type TaskPriority,
  type TaskStatus,
} from '@taskmaster/shared';
import { Link } from 'react-router-dom';
import { Avatar } from '@/components/ui/Avatar';
import { timeAgo } from '@/lib/relative';

const FIELD_NAMES: Record<string, string> = {
  title: 'title',
  status: 'status',
  priority: 'priority',
  assignee: 'assignee',
  dueDate: 'due date',
  estimate: 'estimate',
  labels: 'labels',
  checklist: 'checklist',
  description: 'description',
};

function display(field: string, value: string | null): string {
  if (value === null) return 'none';
  if (field === 'status') return STATUS_LABELS[value as TaskStatus] ?? value;
  if (field === 'priority') return PRIORITY_LABELS[value as TaskPriority] ?? value;
  if (field === 'dueDate') return formatDate(value);
  if (field === 'estimate') return `${value} pts`;
  return value;
}

function describeChange(c: ActivityChange) {
  const name = FIELD_NAMES[c.field] ?? c.field;
  if (c.field === 'description') return <>updated the description</>;
  if (c.field === 'assignee' && c.to === null) return <>unassigned {c.from}</>;
  if (c.field === 'assignee' && c.from === null)
    return (
      <>
        assigned to <b className="font-medium text-fg">{c.to}</b>
      </>
    );
  if (c.from === null)
    return (
      <>
        set {name} to <b className="font-medium text-fg">{display(c.field, c.to)}</b>
      </>
    );
  if (c.to === null) return <>cleared {name}</>;
  return (
    <>
      changed {name} from <span className="text-fg">{display(c.field, c.from)}</span> to{' '}
      <b className="font-medium text-fg">{display(c.field, c.to)}</b>
    </>
  );
}

function summary(a: Activity) {
  switch (a.type) {
    case 'task.created':
      return <>created the task</>;
    case 'task.deleted':
      return <>deleted the task</>;
    case 'comment.added':
      return <>commented</>;
    case 'project.created':
      return <>created the project</>;
    case 'member.added':
      return <>added {a.changes[0]?.to} to the project</>;
    case 'member.removed':
      return <>removed {a.changes[0]?.from} from the project</>;
    default:
      return a.changes.length === 1 ? (
        describeChange(a.changes[0])
      ) : (
        <>updated {a.changes.length} fields</>
      );
  }
}

/** One entry of the activity log ("who changed what, when"). */
export function ActivityItem({
  activity: a,
  showTask,
}: {
  activity: Activity;
  showTask?: boolean;
}) {
  return (
    <li className="flex gap-3 py-2.5">
      <Avatar user={a.actor} size="sm" className="mt-0.5" />
      <div className="min-w-0 flex-1 text-sm text-fg-muted">
        <p>
          <span className="font-medium text-fg">{a.actor.name}</span> {summary(a)}
          {showTask && a.taskKey && (
            <>
              {' '}
              {a.taskId && a.type !== 'task.deleted' ? (
                <Link
                  to={{ search: `?task=${a.taskId}` }}
                  className="font-medium text-fg hover:underline"
                >
                  {a.taskKey}
                </Link>
              ) : (
                <span className="font-medium text-fg">{a.taskKey}</span>
              )}
              <span className="hidden sm:inline"> · {a.taskTitle}</span>
            </>
          )}
        </p>
        {a.type === 'task.updated' && a.changes.length > 1 && (
          <ul className="mt-1 space-y-0.5 text-[13px]">
            {a.changes.map((c) => (
              <li key={c.field}>• {describeChange(c)}</li>
            ))}
          </ul>
        )}
        {a.type === 'comment.added' && a.changes[0]?.to && (
          <p className="mt-1 line-clamp-2 border-l-2 border-line pl-2 text-[13px]">
            {a.changes[0].to}
          </p>
        )}
        <time
          dateTime={a.createdAt}
          title={formatDateTime(a.createdAt)}
          className="mt-0.5 block text-xs text-fg-subtle"
        >
          {timeAgo(a.createdAt)}
        </time>
      </div>
    </li>
  );
}
