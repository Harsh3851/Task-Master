import type {
  AddMemberInput,
  CreateProjectInput,
  CreateTaskInput,
  LabelInput,
  Project,
  ProjectRole,
  Task,
  TaskFilters,
  TaskStatus,
  UpdateProjectInput,
  UpdateTaskInput,
} from '@taskmaster/shared';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { toast } from 'sonner';
import { data, errorMessage } from '@/data';
import { qk } from '@/lib/queryKeys';

/* ------------------------------------------------------------- queries */

export const useProjects = () => useQuery({ queryKey: qk.projects, queryFn: data.projects.list });

export const useProject = (id: string | undefined) =>
  useQuery({
    queryKey: qk.project(id ?? ''),
    queryFn: () => data.projects.get(id!),
    enabled: Boolean(id),
  });

export const useTasks = (projectId: string, filters: TaskFilters = {}) =>
  useQuery({
    queryKey: qk.tasks(projectId, filters),
    queryFn: () => data.tasks.list(projectId, filters),
    placeholderData: keepPreviousData,
  });

export const useMyTasks = (filters: TaskFilters = {}) =>
  useQuery({
    queryKey: qk.myTasks(filters),
    queryFn: () => data.tasks.mine(filters),
    placeholderData: keepPreviousData,
  });

/** Finds a task in any cached list so the drawer can render instantly. */
function cachedTask(qc: QueryClient, id: string): Task | undefined {
  for (const key of [['tasks'], ['my-tasks']]) {
    for (const [, list] of qc.getQueriesData<Task[]>({ queryKey: key })) {
      const hit = list?.find((t) => t.id === id);
      if (hit) return hit;
    }
  }
  return undefined;
}

export function useTask(id: string | null) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: qk.task(id ?? ''),
    queryFn: () => data.tasks.get(id!),
    enabled: Boolean(id),
    placeholderData: () => (id ? cachedTask(qc, id) : undefined),
  });
}

export const useComments = (taskId: string) =>
  useQuery({ queryKey: qk.comments(taskId), queryFn: () => data.tasks.comments(taskId) });

export const useTaskActivity = (taskId: string) =>
  useQuery({ queryKey: qk.taskActivity(taskId), queryFn: () => data.tasks.activity(taskId) });

export const useProjectActivity = (projectId: string) =>
  useQuery({
    queryKey: qk.projectActivity(projectId),
    queryFn: () => data.projects.activity(projectId),
  });

export const useDashboard = (projectId: string) =>
  useQuery({
    queryKey: qk.dashboard(projectId),
    queryFn: () => data.projects.dashboard(projectId),
  });

/* ------------------------------------------------------ cache utilities */

type Snapshot = [readonly unknown[], unknown][];

async function snapshotTaskCaches(qc: QueryClient, id: string): Promise<Snapshot> {
  await Promise.all([
    qc.cancelQueries({ queryKey: ['tasks'] }),
    qc.cancelQueries({ queryKey: ['my-tasks'] }),
    qc.cancelQueries({ queryKey: qk.task(id) }),
  ]);
  return [
    ...qc.getQueriesData({ queryKey: ['tasks'] }),
    ...qc.getQueriesData({ queryKey: ['my-tasks'] }),
    [qk.task(id), qc.getQueryData(qk.task(id))],
  ];
}

function patchTaskCaches(qc: QueryClient, id: string, patch: Partial<Task>) {
  const apply = <T extends Task>(t: T): T => (t.id === id ? { ...t, ...patch } : t);
  qc.setQueriesData<Task[]>({ queryKey: ['tasks'] }, (list) => list?.map(apply));
  qc.setQueriesData<Task[]>({ queryKey: ['my-tasks'] }, (list) => list?.map(apply));
  qc.setQueryData<Task>(qk.task(id), (t) => (t ? apply(t) : t));
}

function restore(qc: QueryClient, snapshot: Snapshot | undefined) {
  snapshot?.forEach(([key, value]) => qc.setQueryData(key, value));
}

/** After any task write: refresh lists, stats and history. */
function invalidateTaskData(qc: QueryClient, projectId: string, taskId?: string) {
  void qc.invalidateQueries({ queryKey: qk.tasks(projectId) });
  void qc.invalidateQueries({ queryKey: ['my-tasks'] });
  void qc.invalidateQueries({ queryKey: qk.dashboard(projectId) });
  void qc.invalidateQueries({ queryKey: qk.projectActivity(projectId) });
  void qc.invalidateQueries({ queryKey: qk.projects });
  if (taskId) {
    void qc.invalidateQueries({ queryKey: qk.task(taskId) });
    void qc.invalidateQueries({ queryKey: qk.taskActivity(taskId) });
  }
}

const onError = (title: string) => (err: unknown) =>
  toast.error(title, { description: errorMessage(err) });

/* ------------------------------------------------------- task mutations */

export function useCreateTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTaskInput) => data.tasks.create(projectId, input),
    onSuccess: (task) => {
      qc.setQueryData(qk.task(task.id), task);
      invalidateTaskData(qc, projectId);
    },
    onError: onError('Could not create task'),
  });
}

interface UpdateVars {
  task: Pick<Task, 'id' | 'projectId'>;
  patch: UpdateTaskInput;
  /** Fields to show immediately (e.g. the assignee's summary for assigneeId). */
  optimistic?: Partial<Task>;
}

export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ task, patch }: UpdateVars) => data.tasks.update(task.id, patch),
    onMutate: async ({ task, optimistic }) => {
      const snapshot = await snapshotTaskCaches(qc, task.id);
      if (optimistic)
        patchTaskCaches(qc, task.id, { ...optimistic, updatedAt: new Date().toISOString() });
      return { snapshot };
    },
    onError: (err, _vars, ctx) => {
      restore(qc, ctx?.snapshot);
      onError('Could not update task')(err);
    },
    onSuccess: (task) => patchTaskCaches(qc, task.id, task),
    onSettled: (_t, _e, { task }) => invalidateTaskData(qc, task.projectId, task.id),
  });
}

interface MoveVars {
  task: Task;
  status: TaskStatus;
  prevId: string | null;
  nextId: string | null;
  /** Order computed locally for the optimistic update. */
  order: number;
}

/** Drag-and-drop move with an optimistic update and rollback on failure. */
export function useMoveTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ task, status, prevId, nextId }: MoveVars) =>
      data.tasks.move(task.id, { status, prevId, nextId }),
    onMutate: async ({ task, status, order }) => {
      const snapshot = await snapshotTaskCaches(qc, task.id);
      patchTaskCaches(qc, task.id, {
        status,
        order,
        completedAt: status === 'done' ? (task.completedAt ?? new Date().toISOString()) : null,
      });
      return { snapshot };
    },
    onError: (err, _vars, ctx) => {
      restore(qc, ctx?.snapshot);
      onError('Could not move task')(err);
    },
    onSuccess: (task) => patchTaskCaches(qc, task.id, task),
    onSettled: (_t, _e, { task }) => invalidateTaskData(qc, task.projectId, task.id),
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (task: Pick<Task, 'id' | 'projectId' | 'key'>) => data.tasks.remove(task.id),
    onSuccess: (_r, task) => {
      qc.setQueriesData<Task[]>({ queryKey: ['tasks'] }, (l) => l?.filter((t) => t.id !== task.id));
      qc.removeQueries({ queryKey: qk.task(task.id) });
      toast.success(`${task.key} deleted`);
      invalidateTaskData(qc, task.projectId);
    },
    onError: onError('Could not delete task'),
  });
}

export function useAddComment(task: Pick<Task, 'id' | 'projectId'>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => data.tasks.addComment(task.id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.comments(task.id) });
      invalidateTaskData(qc, task.projectId, task.id);
    },
    onError: onError('Could not add comment'),
  });
}

export function useDeleteComment(task: Pick<Task, 'id' | 'projectId'>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) => data.tasks.deleteComment(commentId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.comments(task.id) });
      invalidateTaskData(qc, task.projectId, task.id);
    },
    onError: onError('Could not delete comment'),
  });
}

/* ---------------------------------------------------- project mutations */

function useProjectMutation<V, R extends Project | void>(
  fn: (vars: V) => Promise<R>,
  { success, failure }: { success?: string; failure: string },
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (project) => {
      if (project) qc.setQueryData(qk.project(project.id), project);
      void qc.invalidateQueries({ queryKey: qk.projects });
      void qc.invalidateQueries({ queryKey: ['project'] });
      void qc.invalidateQueries({ queryKey: ['activity'] });
      if (success) toast.success(success);
    },
    onError: onError(failure),
  });
}

export const useCreateProject = () =>
  useProjectMutation((input: CreateProjectInput) => data.projects.create(input), {
    success: 'Project created',
    failure: 'Could not create project',
  });

export const useUpdateProject = (id: string) =>
  useProjectMutation((input: UpdateProjectInput) => data.projects.update(id, input), {
    success: 'Project updated',
    failure: 'Could not update project',
  });

export const useDeleteProject = () =>
  useProjectMutation((id: string) => data.projects.remove(id), {
    success: 'Project deleted',
    failure: 'Could not delete project',
  });

export const useAddMember = (id: string) =>
  useProjectMutation((input: AddMemberInput) => data.projects.addMember(id, input), {
    success: 'Member added',
    failure: 'Could not add member',
  });

export const useUpdateMember = (id: string) =>
  useProjectMutation(
    ({ userId, role }: { userId: string; role: ProjectRole }) =>
      data.projects.updateMember(id, userId, role),
    { success: 'Role updated', failure: 'Could not change role' },
  );

export const useRemoveMember = (id: string) =>
  useProjectMutation((userId: string) => data.projects.removeMember(id, userId), {
    success: 'Member removed',
    failure: 'Could not remove member',
  });

export const useCreateLabel = (id: string) =>
  useProjectMutation((input: LabelInput) => data.projects.createLabel(id, input), {
    failure: 'Could not create label',
  });

export const useDeleteLabel = (id: string) =>
  useProjectMutation((labelId: string) => data.projects.deleteLabel(id, labelId), {
    failure: 'Could not delete label',
  });
