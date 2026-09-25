import type { TaskFilters } from '@taskmaster/shared';

/** Centralised TanStack Query keys so invalidation stays consistent. */
export const qk = {
  projects: ['projects'] as const,
  project: (id: string) => ['project', id] as const,
  tasks: (projectId: string, filters?: TaskFilters) =>
    filters ? (['tasks', projectId, filters] as const) : (['tasks', projectId] as const),
  task: (id: string) => ['task', id] as const,
  myTasks: (filters?: TaskFilters) =>
    filters ? (['my-tasks', filters] as const) : (['my-tasks'] as const),
  comments: (taskId: string) => ['comments', taskId] as const,
  taskActivity: (taskId: string) => ['activity', 'task', taskId] as const,
  projectActivity: (projectId: string) => ['activity', 'project', projectId] as const,
  dashboard: (projectId: string) => ['dashboard', projectId] as const,
};
