import type { Activity, Task } from '@taskmaster/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { addMember, api, createProject, createTask, registerUser, type TestUser } from './helpers';
import type { Project } from '@taskmaster/shared';

let owner: TestUser;
let member: TestUser;
let project: Project;

beforeEach(async () => {
  owner = await registerUser('Owner');
  member = await registerUser('Member');
  project = await createProject(owner, 'ATL');
  await addMember(owner, project, member);
});

const column = async (status: string): Promise<string[]> => {
  const res = await api()
    .get(`/api/projects/${project.id}/tasks?status=${status}`)
    .set(owner.auth)
    .expect(200);
  return res.body.tasks.map((t: Task) => t.title);
};

describe('tasks CRUD', () => {
  it('creates tasks with sequential keys and defaults', async () => {
    const a = await createTask(owner, project, { title: 'First' });
    const b = await createTask(member, project, { title: 'Second', priority: 'urgent' });
    expect(a).toMatchObject({ key: 'ATL-1', status: 'todo', priority: 'medium', assignee: null });
    expect(b).toMatchObject({ key: 'ATL-2', priority: 'urgent' });
    expect(b.reporter.id).toBe(member.user.id);
    expect(b.order).toBeGreaterThan(a.order);
  });

  it('validates the payload and project membership of the assignee', async () => {
    const outsider = await registerUser('Outsider');
    const bad = await api()
      .post(`/api/projects/${project.id}/tasks`)
      .set(owner.auth)
      .send({ title: '', status: 'nope' })
      .expect(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');

    const res = await api()
      .post(`/api/projects/${project.id}/tasks`)
      .set(owner.auth)
      .send({ title: 'x', assigneeId: outsider.user.id })
      .expect(400);
    expect(res.body.error.message).toMatch(/member of the project/);
  });

  it('updates fields, tracks completion and writes an activity log', async () => {
    const task = await createTask(owner, project, { title: 'Ship it', dueDate: '2026-10-01' });
    const label = project.labels[0];
    const res = await api()
      .patch(`/api/tasks/${task.id}`)
      .set(member.auth)
      .send({
        status: 'done',
        assigneeId: member.user.id,
        labels: [label.id],
        checklist: [{ text: 'Write tests', done: true }],
      })
      .expect(200);

    expect(res.body.task).toMatchObject({
      status: 'done',
      assignee: { id: member.user.id },
      labels: [label.id],
      dueDate: '2026-10-01',
    });
    expect(res.body.task.completedAt).not.toBeNull();
    expect(res.body.task.checklist[0]).toMatchObject({ text: 'Write tests', done: true });

    const log = await api().get(`/api/tasks/${task.id}/activity`).set(owner.auth).expect(200);
    const [latest, created] = log.body.activity as Activity[];
    expect(created.type).toBe('task.created');
    expect(latest.type).toBe('task.updated');
    expect(latest.actor.id).toBe(member.user.id);
    expect(latest.changes).toEqual(
      expect.arrayContaining([
        { field: 'status', from: 'todo', to: 'done' },
        { field: 'assignee', from: null, to: 'Member' },
        { field: 'labels', from: null, to: 'Bug' },
        { field: 'checklist', from: null, to: '1/1' },
      ]),
    );
  });

  it('only owners or the reporter can delete a task', async () => {
    const byOwner = await createTask(owner, project, { title: 'Owner task' });
    const byMember = await createTask(member, project, { title: 'Member task' });

    const denied = await api().delete(`/api/tasks/${byOwner.id}`).set(member.auth).expect(403);
    expect(denied.body.error.code).toBe('FORBIDDEN');
    await api().delete(`/api/tasks/${byMember.id}`).set(member.auth).expect(204);
    await api().delete(`/api/tasks/${byOwner.id}`).set(owner.auth).expect(204);
    await api().get(`/api/tasks/${byOwner.id}`).set(owner.auth).expect(404);
  });
});

describe('move and ordering', () => {
  it('moves a task between columns and between two neighbours', async () => {
    const a = await createTask(owner, project, { title: 'A', status: 'in_progress' });
    const b = await createTask(owner, project, { title: 'B', status: 'in_progress' });
    const c = await createTask(owner, project, { title: 'C', status: 'todo' });

    const res = await api()
      .patch(`/api/tasks/${c.id}/move`)
      .set(member.auth)
      .send({ status: 'in_progress', prevId: a.id, nextId: b.id })
      .expect(200);
    expect(res.body.task.status).toBe('in_progress');
    expect(await column('in_progress')).toEqual(['A', 'C', 'B']);

    // Move to the top of the column.
    await api()
      .patch(`/api/tasks/${b.id}/move`)
      .set(owner.auth)
      .send({ status: 'in_progress', prevId: null, nextId: a.id })
      .expect(200);
    expect(await column('in_progress')).toEqual(['B', 'A', 'C']);

    const log = await api().get(`/api/tasks/${c.id}/activity`).set(owner.auth).expect(200);
    expect(log.body.activity[0]).toMatchObject({
      type: 'task.moved',
      changes: [{ field: 'status', from: 'todo', to: 'in_progress' }],
    });
  });

  it('rebalances a column when neighbours get too close', async () => {
    const a = await createTask(owner, project, { title: 'A' });
    const b = await createTask(owner, project, { title: 'B' });
    const x = await createTask(owner, project, { title: 'X', status: 'backlog' });
    // Repeatedly insert between A and whatever is directly below it.
    let next = b.id;
    for (let i = 0; i < 60; i += 1) {
      const t = await createTask(owner, project, { title: `N${i}`, status: 'backlog' });
      await api()
        .patch(`/api/tasks/${t.id}/move`)
        .set(owner.auth)
        .send({ status: 'todo', prevId: a.id, nextId: next })
        .expect(200);
      next = t.id;
    }
    await api()
      .patch(`/api/tasks/${x.id}/move`)
      .set(owner.auth)
      .send({ status: 'todo', prevId: a.id, nextId: next })
      .expect(200);
    const titles = await column('todo');
    expect(titles[0]).toBe('A');
    expect(titles[1]).toBe('X');
    expect(titles.at(-1)).toBe('B');
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('rejects neighbours from another column', async () => {
    const a = await createTask(owner, project, { title: 'A', status: 'done' });
    const b = await createTask(owner, project, { title: 'B' });
    await api()
      .patch(`/api/tasks/${b.id}/move`)
      .set(owner.auth)
      .send({ status: 'todo', prevId: a.id })
      .expect(400);
  });
});

describe('filters, search and my tasks', () => {
  beforeEach(async () => {
    await createTask(owner, project, {
      title: 'Fix billing proration',
      priority: 'urgent',
      assigneeId: member.user.id,
      dueDate: '2020-01-01',
      labels: [project.labels[0].id],
    });
    await createTask(owner, project, {
      title: 'Write docs',
      priority: 'low',
      description: 'README',
    });
    await createTask(owner, project, { title: 'Old billing task', status: 'done' });
  });

  const titles = async (qs: string, user = owner) => {
    const res = await api()
      .get(`/api/projects/${project.id}/tasks?${qs}`)
      .set(user.auth)
      .expect(200);
    return res.body.tasks.map((t: Task) => t.title).sort();
  };

  it('filters by status, priority, assignee, label and due date', async () => {
    expect(await titles('status=done')).toEqual(['Old billing task']);
    expect(await titles('priority=urgent,low')).toEqual(['Fix billing proration', 'Write docs']);
    expect(await titles('assignee=me', member)).toEqual(['Fix billing proration']);
    expect(await titles('assignee=unassigned')).toEqual(['Old billing task', 'Write docs']);
    expect(await titles(`label=${project.labels[0].id}`)).toEqual(['Fix billing proration']);
    expect(await titles('due=overdue')).toEqual(['Fix billing proration']);
    expect(await titles('due=none')).toEqual(['Old billing task', 'Write docs']);
  });

  it('searches title, description and task key', async () => {
    expect(await titles('q=billing')).toEqual(['Fix billing proration', 'Old billing task']);
    expect(await titles('q=readme')).toEqual(['Write docs']);
    expect(await titles('q=ATL-2')).toEqual(['Write docs']);
  });

  it('sorts by priority', async () => {
    const res = await api()
      .get(`/api/projects/${project.id}/tasks?sort=priority&dir=desc`)
      .set(owner.auth)
      .expect(200);
    expect(res.body.tasks[0].priority).toBe('urgent');
  });

  it('rejects unknown filter values', async () => {
    await api().get(`/api/projects/${project.id}/tasks?status=bogus`).set(owner.auth).expect(400);
  });

  it('lists tasks assigned to me across projects', async () => {
    const res = await api().get('/api/me/tasks').set(member.auth).expect(200);
    expect(res.body.tasks).toHaveLength(1);
    expect(res.body.tasks[0].project).toMatchObject({ key: 'ATL' });
  });
});

describe('comments and dashboard', () => {
  it('adds, lists and deletes comments with author checks', async () => {
    const task = await createTask(owner, project);
    const created = await api()
      .post(`/api/tasks/${task.id}/comments`)
      .set(member.auth)
      .send({ body: 'Looks good to me' })
      .expect(201);
    expect(created.body.comment.author.id).toBe(member.user.id);

    const list = await api().get(`/api/tasks/${task.id}/comments`).set(owner.auth).expect(200);
    expect(list.body.comments).toHaveLength(1);
    const refreshed = await api().get(`/api/tasks/${task.id}`).set(owner.auth).expect(200);
    expect(refreshed.body.task.commentCount).toBe(1);

    const other = await registerUser('Other');
    await addMember(owner, project, other);
    await api().delete(`/api/comments/${created.body.comment.id}`).set(other.auth).expect(403);
    await api().delete(`/api/comments/${created.body.comment.id}`).set(owner.auth).expect(204);
  });

  it('computes dashboard stats', async () => {
    await createTask(owner, project, { status: 'done' });
    await createTask(owner, project, { assigneeId: member.user.id, estimate: 5 });
    await createTask(owner, project, { dueDate: '2020-01-01' });
    const res = await api()
      .get(`/api/projects/${project.id}/dashboard`)
      .set(member.auth)
      .expect(200);
    const d = res.body.dashboard;
    expect(d).toMatchObject({ total: 3, open: 2, overdue: 1, completedThisWeek: 1 });
    expect(d.byStatus).toMatchObject({ todo: 2, done: 1 });
    expect(d.trend).toHaveLength(14);
    const m = d.workload.find(
      (w: { user: { id: string } | null }) => w.user?.id === member.user.id,
    );
    expect(m).toMatchObject({ open: 1, points: 5 });
    expect(d.recentActivity.length).toBeGreaterThan(0);
  });
});
