import { beforeEach, describe, expect, it } from 'vitest';
import { ApiError } from '@/data/errors';
import { createDemoSource } from '@/data/demo/demoSource';
import { DemoStore } from '@/data/demo/store';
import type { DataSource } from '@/data/source';

let source: DataSource;

beforeEach(async () => {
  source = createDemoSource({ store: new DemoStore(null), latency: 0 });
  await source.auth.demo();
});

const atlas = async () => (await source.projects.list()).find((p) => p.key === 'ATL')!;

describe('demo data source', () => {
  it('seeds the same workspace as the API (30 Atlas tasks, 2 projects)', async () => {
    const projects = await source.projects.list();
    expect(projects.map((p) => p.key)).toEqual(['ATL', 'MKT']);
    const tasks = await source.tasks.list(projects[0].id);
    expect(tasks).toHaveLength(30);
    expect(tasks[0].key).toMatch(/^ATL-\d+$/);
  });

  it('requires a session', async () => {
    await source.auth.logout();
    await expect(source.projects.list()).rejects.toMatchObject({ status: 401 });
  });

  it('creates a task and records activity', async () => {
    const p = await atlas();
    const task = await source.tasks.create(p.id, {
      title: 'Write release notes',
      priority: 'high',
    });
    expect(task).toMatchObject({ key: 'ATL-31', status: 'todo', priority: 'high' });
    const log = await source.tasks.activity(task.id);
    expect(log[0]).toMatchObject({ type: 'task.created', actor: { name: 'Harsh Shukla' } });
  });

  it('moves a task between neighbours in another column', async () => {
    const p = await atlas();
    const tasks = await source.tasks.list(p.id);
    const review = tasks.filter((t) => t.status === 'in_review').sort((a, b) => a.order - b.order);
    const backlogTask = tasks.find((t) => t.status === 'backlog')!;

    const moved = await source.tasks.move(backlogTask.id, {
      status: 'in_review',
      prevId: review[0].id,
      nextId: review[1].id,
    });
    expect(moved.status).toBe('in_review');
    const column = (await source.tasks.list(p.id, { status: ['in_review'] })).map((t) => t.id);
    expect(column.slice(0, 3)).toEqual([review[0].id, backlogTask.id, review[1].id]);
    const [latest] = await source.tasks.activity(backlogTask.id);
    expect(latest).toMatchObject({
      type: 'task.moved',
      changes: [{ field: 'status', from: 'backlog', to: 'in_review' }],
    });
  });

  it('enforces the same RBAC rules as the API', async () => {
    const mkt = (await source.projects.list()).find((p) => p.key === 'MKT')!;
    expect(mkt.myRole).toBe('member');
    await expect(source.projects.remove(mkt.id)).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });
    await expect(source.projects.update(mkt.id, { name: 'Nope' })).rejects.toBeInstanceOf(ApiError);
  });

  it('validates input with the shared schemas', async () => {
    const p = await atlas();
    await expect(source.tasks.create(p.id, { title: '' })).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  });

  it('computes a dashboard from the stored tasks', async () => {
    const p = await atlas();
    const d = await source.projects.dashboard(p.id);
    expect(d.total).toBe(30);
    expect(d.byStatus.done).toBe(8);
    expect(d.overdue).toBeGreaterThan(0);
    expect(d.trend).toHaveLength(14);
    expect(d.recentActivity.length).toBeGreaterThan(0);
  });
});
