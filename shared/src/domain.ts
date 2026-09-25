import {
  PRIORITY_WEIGHT,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus,
} from './constants';
import { addDays, toISODate } from './dates';
import type {
  ActivityChange,
  DashboardStats,
  Task,
  TaskFilters,
  UserSummary,
  WorkloadEntry,
} from './types';

/* ------------------------------------------------------------ activity */

/** Display-level view of a task, used to compute human readable activity diffs. */
export interface TaskSnapshot {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** Assignee display name. */
  assignee: string | null;
  /** Label names. */
  labels: string[];
  dueDate: string | null;
  estimate: number | null;
  checklist: { text: string; done: boolean }[];
}

const checklistSummary = (items: TaskSnapshot['checklist']) =>
  items.length ? `${items.filter((i) => i.done).length}/${items.length}` : null;

/** Field-level changes between two snapshots of the same task. */
export function diffTaskSnapshots(before: TaskSnapshot, after: TaskSnapshot): ActivityChange[] {
  const changes: ActivityChange[] = [];
  const push = (field: string, from: unknown, to: unknown) => {
    const f = from === null || from === undefined || from === '' ? null : String(from);
    const t = to === null || to === undefined || to === '' ? null : String(to);
    if (f !== t) changes.push({ field, from: f, to: t });
  };

  push('title', before.title, after.title);
  push('status', before.status, after.status);
  push('priority', before.priority, after.priority);
  push('assignee', before.assignee, after.assignee);
  push('dueDate', before.dueDate, after.dueDate);
  push('estimate', before.estimate, after.estimate);
  push('labels', [...before.labels].sort().join(', '), [...after.labels].sort().join(', '));
  if (before.description !== after.description) {
    changes.push({ field: 'description', from: null, to: null });
  }
  const checklistBefore = JSON.stringify(before.checklist);
  const checklistAfter = JSON.stringify(after.checklist);
  if (checklistBefore !== checklistAfter) {
    changes.push({
      field: 'checklist',
      from: checklistSummary(before.checklist),
      to: checklistSummary(after.checklist),
    });
  }
  return changes;
}

/* ------------------------------------------------------ filter and sort */

export interface FilterContext {
  userId: string;
  today?: Date;
  labelNames?: Record<string, string>;
}

/** In-memory equivalent of the API's task query (used by the demo data source). */
export function matchesTaskFilters(task: Task, filters: TaskFilters, ctx: FilterContext): boolean {
  const today = toISODate(ctx.today ?? new Date());
  if (filters.status?.length && !filters.status.includes(task.status)) return false;
  if (filters.priority?.length && !filters.priority.includes(task.priority)) return false;
  if (filters.assignee?.length) {
    const ok = filters.assignee.some((a) => {
      if (a === 'unassigned') return task.assignee === null;
      if (a === 'me') return task.assignee?.id === ctx.userId;
      return task.assignee?.id === a;
    });
    if (!ok) return false;
  }
  if (filters.label?.length && !filters.label.some((l) => task.labels.includes(l))) return false;
  if (filters.due) {
    const due = task.dueDate;
    const open = task.status !== 'done';
    const weekEnd = toISODate(addDays(ctx.today ?? new Date(), 6));
    if (filters.due === 'none' && due !== null) return false;
    if (filters.due === 'overdue' && !(due && open && due < today)) return false;
    if (filters.due === 'today' && due !== today) return false;
    if (filters.due === 'week' && !(due && due >= today && due <= weekEnd)) return false;
  }
  if (filters.q) {
    const terms = filters.q.toLowerCase().split(/\s+/).filter(Boolean);
    const haystack = `${task.key} ${task.title} ${task.description}`.toLowerCase();
    if (!terms.every((t) => haystack.includes(t))) return false;
  }
  return true;
}

const STATUS_INDEX = Object.fromEntries(TASK_STATUSES.map((s, i) => [s, i])) as Record<
  TaskStatus,
  number
>;

export function compareTasks(
  a: Task,
  b: Task,
  sort: TaskFilters['sort'] = 'order',
  dir: TaskFilters['dir'] = sort === 'order' || sort === 'title' || sort === 'dueDate'
    ? 'asc'
    : 'desc',
): number {
  const sign = dir === 'asc' ? 1 : -1;
  let result = 0;
  switch (sort) {
    case 'priority':
      result = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
      break;
    case 'dueDate':
      // Tasks without a due date always sort last.
      if (a.dueDate === b.dueDate) result = 0;
      else if (!a.dueDate) return 1;
      else if (!b.dueDate) return -1;
      else result = a.dueDate < b.dueDate ? -1 : 1;
      break;
    case 'createdAt':
      result = a.createdAt.localeCompare(b.createdAt);
      break;
    case 'updatedAt':
      result = a.updatedAt.localeCompare(b.updatedAt);
      break;
    case 'title':
      result = a.title.localeCompare(b.title);
      break;
    case 'status':
      result = STATUS_INDEX[a.status] - STATUS_INDEX[b.status];
      break;
    default:
      result = STATUS_INDEX[a.status] - STATUS_INDEX[b.status] || a.order - b.order;
  }
  return result * sign || a.number - b.number;
}

/* ------------------------------------------------------------ dashboard */

export const TREND_DAYS = 14;

/** In-memory dashboard computation (the API computes the same numbers with an aggregation). */
export function computeDashboard(
  tasks: Task[],
  members: UserSummary[],
  now: Date = new Date(),
): DashboardStats {
  const today = toISODate(now);
  const weekEnd = toISODate(addDays(now, 6));
  const weekStart = toISODate(addDays(now, -6));

  const byStatus = Object.fromEntries(TASK_STATUSES.map((s) => [s, 0])) as Record<
    TaskStatus,
    number
  >;
  const byPriority = Object.fromEntries(TASK_PRIORITIES.map((p) => [p, 0])) as Record<
    TaskPriority,
    number
  >;
  let overdue = 0;
  let dueThisWeek = 0;
  let completedThisWeek = 0;

  const workload = new Map<string, WorkloadEntry>();
  for (const m of members) {
    workload.set(m.id, { user: m, open: 0, inProgress: 0, done: 0, points: 0 });
  }
  const unassigned: WorkloadEntry = { user: null, open: 0, inProgress: 0, done: 0, points: 0 };

  const trend = Array.from({ length: TREND_DAYS }, (_, i) => ({
    date: toISODate(addDays(now, i - TREND_DAYS + 1)),
    created: 0,
    completed: 0,
  }));
  const trendIndex = new Map(trend.map((p, i) => [p.date, i]));

  for (const t of tasks) {
    byStatus[t.status] += 1;
    byPriority[t.priority] += 1;
    const open = t.status !== 'done';
    if (open && t.dueDate && t.dueDate < today) overdue += 1;
    if (open && t.dueDate && t.dueDate >= today && t.dueDate <= weekEnd) dueThisWeek += 1;
    const completedDay = t.completedAt ? toISODate(new Date(t.completedAt)) : null;
    if (!open && completedDay && completedDay >= weekStart) completedThisWeek += 1;

    const entry = t.assignee
      ? (workload.get(t.assignee.id) ??
        workload
          .set(t.assignee.id, {
            user: t.assignee,
            open: 0,
            inProgress: 0,
            done: 0,
            points: 0,
          })
          .get(t.assignee.id)!)
      : unassigned;
    if (open) {
      entry.open += 1;
      entry.points += t.estimate ?? 0;
      if (t.status === 'in_progress' || t.status === 'in_review') entry.inProgress += 1;
    } else {
      entry.done += 1;
    }

    const createdIdx = trendIndex.get(toISODate(new Date(t.createdAt)));
    if (createdIdx !== undefined) trend[createdIdx].created += 1;
    const completedIdx = completedDay ? trendIndex.get(completedDay) : undefined;
    if (completedIdx !== undefined) trend[completedIdx].completed += 1;
  }

  const workloadList = [...workload.values()].sort(
    (a, b) => b.open - a.open || (a.user?.name ?? '').localeCompare(b.user?.name ?? ''),
  );
  if (unassigned.open + unassigned.done > 0) workloadList.push(unassigned);

  return {
    total: tasks.length,
    open: tasks.length - byStatus.done,
    byStatus,
    byPriority,
    overdue,
    dueThisWeek,
    completedThisWeek,
    trend,
    workload: workloadList,
  };
}
