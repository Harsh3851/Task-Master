import { describe, expect, it } from 'vitest';
import { addMember, api, createProject, createTask, registerUser } from './helpers';

describe('projects and RBAC', () => {
  it('creates a project with the creator as owner and default labels', async () => {
    const owner = await registerUser('Owner');
    const project = await createProject(owner, 'ATL');
    expect(project).toMatchObject({ key: 'ATL', myRole: 'owner', openTaskCount: 0 });
    expect(project.members).toHaveLength(1);
    expect(project.labels.map((l) => l.name)).toEqual(['Bug', 'Feature', 'Improvement']);
  });

  it('lists only projects the user belongs to', async () => {
    const a = await registerUser('Alice');
    const b = await registerUser('Bob');
    await createProject(a, 'AAA');
    await createProject(b, 'BBB');
    const res = await api().get('/api/projects').set(a.auth).expect(200);
    expect(res.body.projects.map((p: { key: string }) => p.key)).toEqual(['AAA']);
  });

  it('forbids non-members from reading a project or its tasks', async () => {
    const owner = await registerUser('Owner');
    const outsider = await registerUser('Outsider');
    const project = await createProject(owner);
    const task = await createTask(owner, project);

    const res = await api().get(`/api/projects/${project.id}`).set(outsider.auth).expect(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    await api().get(`/api/projects/${project.id}/tasks`).set(outsider.auth).expect(403);
    await api().get(`/api/tasks/${task.id}`).set(outsider.auth).expect(403);
    await api()
      .patch(`/api/tasks/${task.id}`)
      .set(outsider.auth)
      .send({ title: 'hijack' })
      .expect(403);
    await api().get(`/api/projects/${project.id}/dashboard`).set(outsider.auth).expect(403);
  });

  it('only owners can update, delete or manage members of a project', async () => {
    const owner = await registerUser('Owner');
    const member = await registerUser('Member');
    const third = await registerUser('Third');
    const project = await createProject(owner);
    await addMember(owner, project, member);

    await api()
      .patch(`/api/projects/${project.id}`)
      .set(member.auth)
      .send({ name: 'Renamed' })
      .expect(403);
    await api().delete(`/api/projects/${project.id}`).set(member.auth).expect(403);
    await api()
      .post(`/api/projects/${project.id}/members`)
      .set(member.auth)
      .send({ email: third.user.email })
      .expect(403);
    await api()
      .post(`/api/projects/${project.id}/labels`)
      .set(member.auth)
      .send({ name: 'Nope', color: '#000000' })
      .expect(403);

    const ok = await api()
      .patch(`/api/projects/${project.id}`)
      .set(owner.auth)
      .send({ name: 'Renamed' })
      .expect(200);
    expect(ok.body.project.name).toBe('Renamed');
  });

  it('members see the project with the member role and can leave', async () => {
    const owner = await registerUser('Owner');
    const member = await registerUser('Member');
    const project = await createProject(owner);
    await addMember(owner, project, member);

    const res = await api().get(`/api/projects/${project.id}`).set(member.auth).expect(200);
    expect(res.body.project.myRole).toBe('member');
    await api()
      .delete(`/api/projects/${project.id}/members/${member.user.id}`)
      .set(member.auth)
      .expect(204);
    await api().get(`/api/projects/${project.id}`).set(member.auth).expect(403);
  });

  it('keeps at least one owner', async () => {
    const owner = await registerUser('Owner');
    const project = await createProject(owner);
    const res = await api()
      .patch(`/api/projects/${project.id}/members/${owner.user.id}`)
      .set(owner.auth)
      .send({ role: 'member' })
      .expect(400);
    expect(res.body.error.message).toMatch(/at least one owner/);
  });

  it('returns 404 for unknown users when adding members and for bad ids', async () => {
    const owner = await registerUser('Owner');
    const project = await createProject(owner);
    const res = await api()
      .post(`/api/projects/${project.id}/members`)
      .set(owner.auth)
      .send({ email: 'ghost@example.com' })
      .expect(404);
    expect(res.body.error.code).toBe('USER_NOT_FOUND');
    await api().get('/api/projects/not-an-id').set(owner.auth).expect(404);
  });

  it('deleting a project removes its tasks', async () => {
    const owner = await registerUser('Owner');
    const project = await createProject(owner);
    const task = await createTask(owner, project);
    await api().delete(`/api/projects/${project.id}`).set(owner.auth).expect(204);
    await api().get(`/api/tasks/${task.id}`).set(owner.auth).expect(404);
  });
});
