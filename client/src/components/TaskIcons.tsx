import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  type Label,
  type TaskPriority,
  type TaskStatus,
} from '@taskmaster/shared';
import { cn } from '@/lib/cn';

export const STATUS_COLORS: Record<TaskStatus, string> = {
  backlog: '#94a3b8',
  todo: '#64748b',
  in_progress: '#f59e0b',
  in_review: '#8b5cf6',
  done: '#22c55e',
};

const STATUS_FILL: Record<TaskStatus, number> = {
  backlog: 0,
  todo: 0,
  in_progress: 0.5,
  in_review: 0.75,
  done: 1,
};

/** Linear-style status glyph: a ring that fills up as the task progresses. */
export function StatusIcon({ status, className }: { status: TaskStatus; className?: string }) {
  const color = STATUS_COLORS[status];
  const fill = STATUS_FILL[status];
  const r = 3.5;
  const c = 2 * Math.PI * r;
  return (
    <svg
      viewBox="0 0 14 14"
      className={cn('h-3.5 w-3.5 shrink-0', className)}
      role="img"
      aria-label={STATUS_LABELS[status]}
    >
      <circle
        cx="7"
        cy="7"
        r="6"
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeDasharray={status === 'backlog' ? '2 2' : undefined}
      />
      {status === 'done' ? (
        <>
          <circle cx="7" cy="7" r="6" fill={color} />
          <path
            d="M4.3 7.2l1.8 1.8 3.6-3.8"
            fill="none"
            stroke="white"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : fill > 0 ? (
        <circle
          cx="7"
          cy="7"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={r * 2}
          strokeDasharray={`${c * fill} ${c}`}
          transform="rotate(-90 7 7)"
        />
      ) : null}
    </svg>
  );
}

export const PRIORITY_COLORS: Record<TaskPriority, string> = {
  low: '#94a3b8',
  medium: '#0ea5e9',
  high: '#f59e0b',
  urgent: '#ef4444',
};

/** Signal-bar priority glyph; urgent gets a filled alert square. */
export function PriorityIcon({
  priority,
  className,
}: {
  priority: TaskPriority;
  className?: string;
}) {
  if (priority === 'urgent') {
    return (
      <svg
        viewBox="0 0 14 14"
        className={cn('h-3.5 w-3.5 shrink-0', className)}
        role="img"
        aria-label="Urgent priority"
      >
        <rect x="1" y="1" width="12" height="12" rx="3" fill={PRIORITY_COLORS.urgent} />
        <path d="M7 4v3.6" stroke="white" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="7" cy="10" r="0.9" fill="white" />
      </svg>
    );
  }
  const level = { low: 1, medium: 2, high: 3 }[priority];
  return (
    <svg
      viewBox="0 0 14 14"
      className={cn('h-3.5 w-3.5 shrink-0', className)}
      role="img"
      aria-label={`${PRIORITY_LABELS[priority]} priority`}
    >
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={1.5 + i * 4}
          y={9 - i * 3}
          width="3"
          height={4 + i * 3}
          rx="1"
          fill={i < level ? PRIORITY_COLORS[priority] : 'rgb(var(--line-strong))'}
        />
      ))}
    </svg>
  );
}

export function LabelChip({ label, className }: { label: Label; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1 truncate rounded-full border border-line bg-surface px-1.5 py-px text-[11px] font-medium text-fg-muted',
        className,
      )}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: label.color }}
        aria-hidden
      />
      <span className="truncate">{label.name}</span>
    </span>
  );
}
