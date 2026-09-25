import type {
  Activity,
  AuthResponse,
  AuthUser,
  Comment,
  Dashboard,
  Project,
  Task,
  TaskFilters,
  TaskWithProject,
} from '@taskmaster/shared';
import type { DataSource } from '../source';
import { createHttpClient } from './http';

const filterQuery = (f: TaskFilters = {}) => ({ ...f });

export function createApiSource(baseUrl: string): DataSource {
  const http = createHttpClient(baseUrl);
  const { request } = http;

  const startSession = (res: AuthResponse): AuthUser => {
    http.setAccessToken(res.accessToken);
    return res.user;
  };

  return {
    mode: 'api',

    auth: {
      async restore() {
        const session = await http.refresh();
        return session?.user ?? null;
      },
      login: async (input) =>
        startSession(await request('/auth/login', { method: 'POST', body: input, auth: false })),
      register: async (input) =>
        startSession(await request('/auth/register', { method: 'POST', body: input, auth: false })),
      demo: async () => startSession(await request('/auth/demo', { method: 'POST', auth: false })),
      async logout() {
        await request('/auth/logout', { method: 'POST', auth: false }).catch(() => undefined);
        http.setAccessToken(null);
      },
      onExpired: (listener) => {
        const off = http.onExpired(listener);
        return () => void off();
      },
    },

    projects: {
      list: async () => (await request<{ projects: Project[] }>('/projects')).projects,
      get: async (id) => (await request<{ project: Project }>(`/projects/${id}`)).project,
      create: async (input) =>
        (await request<{ project: Project }>('/projects', { method: 'POST', body: input })).project,
      update: async (id, input) =>
        (await request<{ project: Project }>(`/projects/${id}`, { method: 'PATCH', body: input }))
          .project,
      remove: (id) => request(`/projects/${id}`, { method: 'DELETE' }),
      addMember: async (id, input) =>
        (
          await request<{ project: Project }>(`/projects/${id}/members`, {
            method: 'POST',
            body: input,
          })
        ).project,
      updateMember: async (id, userId, role) =>
        (
          await request<{ project: Project }>(`/projects/${id}/members/${userId}`, {
            method: 'PATCH',
            body: { role },
          })
        ).project,
      removeMember: (id, userId) =>
        request(`/projects/${id}/members/${userId}`, { method: 'DELETE' }),
      createLabel: async (id, input) =>
        (
          await request<{ project: Project }>(`/projects/${id}/labels`, {
            method: 'POST',
            body: input,
          })
        ).project,
      deleteLabel: async (id, labelId) =>
        (
          await request<{ project: Project }>(`/projects/${id}/labels/${labelId}`, {
            method: 'DELETE',
          })
        ).project,
      activity: async (id) =>
        (await request<{ activity: Activity[] }>(`/projects/${id}/activity`)).activity,
      dashboard: async (id) =>
        (await request<{ dashboard: Dashboard }>(`/projects/${id}/dashboard`)).dashboard,
    },

    tasks: {
      list: async (projectId, filters) =>
        (
          await request<{ tasks: Task[] }>(`/projects/${projectId}/tasks`, {
            query: filterQuery(filters),
          })
        ).tasks,
      mine: async (filters) =>
        (await request<{ tasks: TaskWithProject[] }>('/me/tasks', { query: filterQuery(filters) }))
          .tasks,
      get: async (id) => (await request<{ task: Task }>(`/tasks/${id}`)).task,
      create: async (projectId, input) =>
        (
          await request<{ task: Task }>(`/projects/${projectId}/tasks`, {
            method: 'POST',
            body: input,
          })
        ).task,
      update: async (id, input) =>
        (await request<{ task: Task }>(`/tasks/${id}`, { method: 'PATCH', body: input })).task,
      move: async (id, input) =>
        (await request<{ task: Task }>(`/tasks/${id}/move`, { method: 'PATCH', body: input })).task,
      remove: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
      activity: async (id) =>
        (await request<{ activity: Activity[] }>(`/tasks/${id}/activity`)).activity,
      comments: async (id) =>
        (await request<{ comments: Comment[] }>(`/tasks/${id}/comments`)).comments,
      addComment: async (id, body) =>
        (
          await request<{ comment: Comment }>(`/tasks/${id}/comments`, {
            method: 'POST',
            body: { body },
          })
        ).comment,
      deleteComment: (commentId) => request(`/comments/${commentId}`, { method: 'DELETE' }),
    },
  };
}
