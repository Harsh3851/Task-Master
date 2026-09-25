import { describe, expect, it } from 'vitest';
import {
  computeDashboard,
  diffTaskSnapshots,
  formatDate,
  formatDateTime,
  matchesTaskFilters,
  orderBetween,
  taskQuerySchema,
  type Task,
  type TaskSnapshot,
} from '../src';

const user = { id: 'u1', name: 'Asha', email: 'a@x.dev', avatarColor: '#000000' };

function task(overrides: Partial<Task> = {}): Task {
  return {
    id: 't1',
    projectId: 'p1',
    number: 1,
    key: 'ATL-1',
    title: 'Fix login redirect',
    description: 'Users land on a blank page',
    status: 'todo',
    priority: 'medium',
    assignee: user,
    reporter: user,
    labels: [],
    dueDate: null,
    estimate: 3,
    checklist: [],
    order: 1024,
    completedAt: null,
    commentCount: 0,
    createdAt: '2026-09-20T10:00:00.000Z',
    updatedAt: '2026-09-20T10:00:00.000Z',
    ...overrides,
  };
}

describe('dates', () => {
  it('formats calendar dates as DD-MM-YYYY', () => {
    expect(formatDate('2026-09-05')).toBe('05-09-2026');
    expect(formatDate(null)).toBe('');
  });
  it('formats timestamps with 24h time', () => {
    expect(formatDateTime(new Date(2026, 0, 2, 9, 7))).toBe('02-01-2026, 09:07');
  });
});

describe('orderBetween', () => {
  it('handles empty column, top, bottom and middle', () => {
    expect(orderBetween()).toBe(1024);
    expect(orderBetween(1024, null)).toBe(2048);
    expect(orderBetween(null, 1024)).toBe(0);
    expect(orderBetween(1024, 2048)).toBe(1536);
  });
});

describe('diffTaskSnapshots', () => {
  const base: TaskSnapshot = {
    title: 'A',
    description: '',
    status: 'todo',
    priority: 'low',
    assignee: null,
    labels: ['Bug'],
    dueDate: null,
    estimate: null,
    checklist: [],
  };
  it('reports only changed fields', () => {
    const changes = diffTaskSnapshots(base, {
      ...base,
      status: 'done',
      assignee: 'Asha',
      checklist: [{ text: 'x', done: true }],
    });
    expect(changes).toEqual([
      { field: 'status', from: 'todo', to: 'done' },
      { field: 'assignee', from: null, to: 'Asha' },
      { field: 'checklist', from: null, to: '1/1' },
    ]);
  });
  it('returns nothing for identical snapshots', () => {
    expect(diffTaskSnapshots(base, { ...base, labels: ['Bug'] })).toEqual([]);
  });
});

describe('matchesTaskFilters', () => {
  const today = new Date(2026, 8, 25);
  it('filters by due bucket', () => {
    const overdue = task({ dueDate: '2026-09-20' });
    const ctx = { userId: 'u1', today };
    expect(matchesTaskFilters(overdue, { due: 'overdue' }, ctx)).toBe(true);
    expect(matchesTaskFilters({ ...overdue, status: 'done' }, { due: 'overdue' }, ctx)).toBe(false);
    expect(matchesTaskFilters(task({ dueDate: '2026-09-30' }), { due: 'week' }, ctx)).toBe(true);
  });
  it('supports me / unassigned and full-text search', () => {
    const ctx = { userId: 'u1', today };
    expect(matchesTaskFilters(task(), { assignee: ['me'] }, ctx)).toBe(true);
    expect(matchesTaskFilters(task(), { assignee: ['unassigned'] }, ctx)).toBe(false);
    expect(matchesTaskFilters(task(), { q: 'blank login' }, ctx)).toBe(true);
    expect(matchesTaskFilters(task(), { q: 'billing' }, ctx)).toBe(false);
  });
});

describe('computeDashboard', () => {
  it('counts statuses, overdue and workload', () => {
    const now = new Date(2026, 8, 25, 12);
    const stats = computeDashboard(
      [
        task({ id: 'a', dueDate: '2026-09-20' }),
        task({ id: 'b', status: 'done', completedAt: now.toISOString() }),
        task({ id: 'c', assignee: null, dueDate: '2026-09-27' }),
      ],
      [user],
      now,
    );
    expect(stats.total).toBe(3);
    expect(stats.byStatus.done).toBe(1);
    expect(stats.overdue).toBe(1);
    expect(stats.dueThisWeek).toBe(1);
    expect(stats.completedThisWeek).toBe(1);
    expect(stats.workload[0]).toMatchObject({ user: { id: 'u1' }, open: 1, done: 1 });
    expect(stats.workload.at(-1)).toMatchObject({ user: null, open: 1 });
    expect(stats.trend).toHaveLength(14);
  });
});

describe('taskQuerySchema', () => {
  it('parses comma separated query params', () => {
    expect(taskQuerySchema.parse({ status: 'todo,done', assignee: 'me' })).toEqual({
      status: ['todo', 'done'],
      assignee: ['me'],
    });
    expect(taskQuerySchema.safeParse({ status: 'nope' }).success).toBe(false);
  });
});
