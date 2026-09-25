import type { AuthResponse, Project, Task } from '@taskmaster/shared';
import request from 'supertest';
import { createApp } from '../src/app';

export const app = createApp();
export const api = () => request(app);

export interface TestUser {
  token: string;
  user: AuthResponse['user'];
  cookie: string;
  auth: { Authorization: string };
}

let counter = 0;

export async function registerUser(name = 'Test User'): Promise<TestUser> {
  counter += 1;
  const email = `${name.toLowerCase().replace(/\s+/g, '.')}.${counter}@example.com`;
  const res = await api()
    .post('/api/auth/register')
    .send({ name, email, password: 'correct-horse-1' })
    .expect(201);
  const cookie = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0] ?? '';
  return {
    token: res.body.accessToken,
    user: res.body.user,
    cookie: cookie.split(';')[0],
    auth: { Authorization: `Bearer ${res.body.accessToken}` },
  };
}

export async function createProject(owner: TestUser, key = 'TST'): Promise<Project> {
  const res = await api()
    .post('/api/projects')
    .set(owner.auth)
    .send({ name: 'Test project', key })
    .expect(201);
  return res.body.project;
}

export async function addMember(owner: TestUser, project: Project, member: TestUser) {
  await api()
    .post(`/api/projects/${project.id}/members`)
    .set(owner.auth)
    .send({ email: member.user.email })
    .expect(201);
}

export async function createTask(
  user: TestUser,
  project: Project,
  body: Record<string, unknown> = {},
): Promise<Task> {
  const res = await api()
    .post(`/api/projects/${project.id}/tasks`)
    .set(user.auth)
    .send({ title: 'A task', ...body })
    .expect(201);
  return res.body.task;
}
