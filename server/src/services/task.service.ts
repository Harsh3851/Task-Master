import {
  addDays,
  compareTasks,
  diffTaskSnapshots,
  needsRebalance,
  orderBetween,
  rebalancedOrders,
  toISODate,
  type CreateTaskData,
  type MoveTaskInput,
  type Task as TaskDTO,
  type TaskQuery,
  type TaskSnapshot,
  type TaskStatus,
  type TaskWithProject,
  type UpdateTaskData,
} from '@taskmaster/shared';
import { isValidObjectId, Types, type FilterQuery } from 'mongoose';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { toTaskDTO, type LeanTask } from '../lib/serialize';
import { Comment } from '../models/Comment';
import { Project, type ProjectDoc } from '../models/Project';
import { Task, type TaskAttrs } from '../models/Task';
import { User, USER_PUBLIC_FIELDS } from '../models/User';
import { requireMembership } from './access.service';
import { recordActivity } from './activity.service';

const POPULATE = [
  { path: 'assignee', select: USER_PUBLIC_FIELDS },
  { path: 'reporter', select: USER_PUBLIC_FIELDS },
];

/** Calendar date (YYYY-MM-DD) to the UTC-midnight Date we store. */
const toStoredDate = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00.000Z`) : null);
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function loadTaskDTO(taskId: Types.ObjectId | string, projectKey: string): Promise<TaskDTO> {
  const task = await Task.findById(taskId).populate(POPULATE).lean<LeanTask>();
  if (!task) throw notFound('Task');
  return toTaskDTO(task, projectKey);
}

/** Loads a task and verifies the caller is a member of its project. */
async function requireTaskAccess(userId: string, taskId: string) {
  if (!isValidObjectId(taskId)) throw notFound('Task');
  const task = await Task.findById(taskId);
  if (!task) throw notFound('Task');
  const membership = await requireMembership(String(task.project), userId);
  return { task, ...membership };
}

function assertMember(project: ProjectDoc, userId: string | null | undefined) {
  if (userId && !project.members.some((m) => String(m.user) === userId)) {
    throw badRequest('Assignee must be a member of the project');
  }
}

function assertLabels(project: ProjectDoc, labels: string[] | undefined) {
  if (!labels) return;
  const known = new Set(project.labels.map((l) => String(l._id)));
  const unknown = labels.filter((l) => !known.has(l));
  if (unknown.length) throw badRequest('Unknown label for this project', { labels: unknown });
}

async function snapshot(task: TaskAttrs, project: ProjectDoc): Promise<TaskSnapshot> {
  const labelNames = new Map(project.labels.map((l) => [String(l._id), l.name]));
  const assignee = task.assignee
    ? await User.findById(task.assignee).select('name').lean<{ name: string }>()
    : null;
  return {
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    assignee: assignee?.name ?? null,
    labels: task.labels.map((l) => labelNames.get(String(l)) ?? 'Unknown'),
    dueDate: task.dueDate ? task.dueDate.toISOString().slice(0, 10) : null,
    estimate: task.estimate,
    checklist: task.checklist.map((c) => ({ text: c.text, done: c.done })),
  };
}

async function bottomOrder(projectId: Types.ObjectId, status: TaskStatus): Promise<number> {
  const last = await Task.findOne({ project: projectId, status })
    .sort({ order: -1 })
    .select('order')
    .lean<{ order: number }>();
  return orderBetween(last?.order, null);
}

const taskKey = (project: ProjectDoc, number: number) => `${project.key}-${number}`;

/* ---------------------------------------------------------------- query */

function buildFilter(query: TaskQuery, userId: string): FilterQuery<TaskAttrs> {
  const filter: FilterQuery<TaskAttrs> = {};
  if (query.status?.length) filter.status = { $in: query.status };
  if (query.priority?.length) filter.priority = { $in: query.priority };
  if (query.assignee?.length) {
    filter.assignee = {
      $in: query.assignee.map((a) => (a === 'unassigned' ? null : a === 'me' ? userId : a)),
    };
  }
  if (query.label?.length) filter.labels = { $in: query.label };
  if (query.due) {
    const today = toStoredDate(toISODate(new Date()))!;
    const weekEnd = toStoredDate(toISODate(addDays(new Date(), 6)))!;
    if (query.due === 'none') filter.dueDate = null;
    if (query.due === 'today') filter.dueDate = today;
    if (query.due === 'week') filter.dueDate = { $gte: today, $lte: weekEnd };
    if (query.due === 'overdue') {
      filter.dueDate = { $lt: today };
      filter.status = { ...(filter.status ?? {}), $ne: 'done' };
    }
  }
  if (query.q) {
    // Every search term must match the title, description or task number.
    filter.$and = query.q
      .split(/\s+/)
      .filter(Boolean)
      .map((term) => {
        const rx = new RegExp(escapeRegex(term), 'i');
        const number = Number(term.replace(/^[a-z]+-/i, ''));
        return {
          $or: [
            { title: rx },
            { description: rx },
            ...(Number.isInteger(number) && number > 0 ? [{ number }] : []),
          ],
        };
      });
  }
  return filter;
}

export async function listTasks(
  userId: string,
  projectId: string,
  query: TaskQuery,
): Promise<TaskDTO[]> {
  const { project } = await requireMembership(projectId, userId);
  const rows = await Task.find({ project: project._id, ...buildFilter(query, userId) })
    .populate(POPULATE)
    .lean<LeanTask[]>();
  return rows
    .map((t) => toTaskDTO(t, project.key))
    .sort((a, b) => compareTasks(a, b, query.sort, query.dir));
}

/** Tasks assigned to the caller across every project they belong to. */
export async function listMyTasks(userId: string, query: TaskQuery): Promise<TaskWithProject[]> {
  const projects = await Project.find({ 'members.user': userId }).select('name key color').lean();
  const byId = new Map(projects.map((p) => [String(p._id), p]));
  const rows = await Task.find({
    ...buildFilter({ ...query, assignee: undefined }, userId),
    project: { $in: projects.map((p) => p._id) },
    assignee: new Types.ObjectId(userId),
  })
    .populate(POPULATE)
    .lean<LeanTask[]>();
  return rows
    .map((t) => {
      const p = byId.get(String(t.project))!;
      return {
        ...toTaskDTO(t, p.key),
        project: { id: String(p._id), name: p.name, key: p.key, color: p.color },
      };
    })
    .sort((a, b) => compareTasks(a, b, query.sort ?? 'dueDate', query.dir));
}

export async function getTask(userId: string, taskId: string): Promise<TaskDTO> {
  const { task, project } = await requireTaskAccess(userId, taskId);
  return loadTaskDTO(task._id, project.key);
}

/* -------------------------------------------------------------- mutations */

export async function createTask(
  userId: string,
  projectId: string,
  input: CreateTaskData,
): Promise<TaskDTO> {
  const { project } = await requireMembership(projectId, userId);
  assertMember(project, input.assigneeId);
  assertLabels(project, input.labels);

  // Atomic counter so concurrent creates never share a task number.
  const counter = await Project.findByIdAndUpdate(
    project._id,
    { $inc: { taskSeq: 1 } },
    { new: true, projection: { taskSeq: 1 } },
  );
  const number = counter!.taskSeq;

  const task = await Task.create({
    project: project._id,
    number,
    title: input.title,
    description: input.description,
    status: input.status,
    priority: input.priority,
    assignee: input.assigneeId,
    reporter: userId,
    labels: input.labels,
    dueDate: toStoredDate(input.dueDate),
    estimate: input.estimate,
    checklist: input.checklist.map(({ text, done }) => ({ text, done })),
    order: await bottomOrder(project._id, input.status),
    completedAt: input.status === 'done' ? new Date() : null,
  });

  await recordActivity({
    project: project._id,
    actor: userId,
    type: 'task.created',
    task: { _id: task._id, key: taskKey(project, number), title: task.title },
  });
  return loadTaskDTO(task._id, project.key);
}

export async function updateTask(
  userId: string,
  taskId: string,
  input: UpdateTaskData,
): Promise<TaskDTO> {
  const { task, project } = await requireTaskAccess(userId, taskId);
  if (input.assigneeId !== undefined) assertMember(project, input.assigneeId);
  assertLabels(project, input.labels);

  const before = await snapshot(task, project);
  const previousStatus = task.status;

  const { assigneeId, dueDate, checklist, ...rest } = input;
  task.set(rest);
  if (assigneeId !== undefined) task.assignee = assigneeId ? new Types.ObjectId(assigneeId) : null;
  if (dueDate !== undefined) task.dueDate = toStoredDate(dueDate);
  if (checklist) {
    task.set(
      'checklist',
      checklist.map((c) => ({
        ...(c.id && isValidObjectId(c.id) ? { _id: c.id } : {}),
        text: c.text,
        done: c.done,
      })),
    );
  }
  if (input.status && input.status !== previousStatus) {
    task.order = await bottomOrder(project._id, input.status);
    task.completedAt = input.status === 'done' ? new Date() : null;
  }
  await task.save();

  const changes = diffTaskSnapshots(before, await snapshot(task, project));
  if (changes.length) {
    await recordActivity({
      project: project._id,
      actor: userId,
      type: 'task.updated',
      task: { _id: task._id, key: taskKey(project, task.number), title: task.title },
      changes,
    });
  }
  return loadTaskDTO(task._id, project.key);
}

/**
 * Moves a task to `status`, between `prevId` (above) and `nextId` (below).
 * Uses fractional ranking so only the moved task is written, and re-spaces the
 * column when two neighbours get too close.
 */
export async function moveTask(
  userId: string,
  taskId: string,
  input: MoveTaskInput,
): Promise<TaskDTO> {
  const { task, project } = await requireTaskAccess(userId, taskId);

  const neighbour = async (id: string | null | undefined) => {
    if (!id) return null;
    if (id === taskId) throw badRequest('A task cannot be its own neighbour');
    const n = await Task.findOne({ _id: id, project: project._id, status: input.status })
      .select('order')
      .lean<{ _id: Types.ObjectId; order: number }>();
    if (!n) throw badRequest('Neighbour task must be in the target column of the same project');
    return n;
  };

  let [prev, next] = await Promise.all([neighbour(input.prevId), neighbour(input.nextId)]);
  if (prev && next && prev.order >= next.order) {
    throw badRequest('prevId must be above nextId');
  }

  if (needsRebalance(prev?.order, next?.order)) {
    const column = await Task.find({
      project: project._id,
      status: input.status,
      _id: { $ne: task._id },
    })
      .sort({ order: 1 })
      .select('_id')
      .lean();
    const orders = rebalancedOrders(column.length);
    await Task.bulkWrite(
      column.map((c, i) => ({
        updateOne: { filter: { _id: c._id }, update: { $set: { order: orders[i] } } },
      })),
    );
    const index = new Map(column.map((c, i) => [String(c._id), orders[i]]));
    prev = prev && { ...prev, order: index.get(String(prev._id))! };
    next = next && { ...next, order: index.get(String(next._id))! };
  }

  const fromStatus = task.status;
  task.order =
    prev || next
      ? orderBetween(prev?.order, next?.order)
      : await bottomOrder(project._id, input.status);
  if (fromStatus !== input.status) {
    task.status = input.status;
    task.completedAt = input.status === 'done' ? new Date() : null;
  }
  await task.save();

  if (fromStatus !== input.status) {
    await recordActivity({
      project: project._id,
      actor: userId,
      type: 'task.moved',
      task: { _id: task._id, key: taskKey(project, task.number), title: task.title },
      changes: [{ field: 'status', from: fromStatus, to: input.status }],
    });
  }
  return loadTaskDTO(task._id, project.key);
}

/** Owners can delete any task; members can delete tasks they reported. */
export async function deleteTask(userId: string, taskId: string): Promise<void> {
  const { task, project, role } = await requireTaskAccess(userId, taskId);
  if (role !== 'owner' && String(task.reporter) !== userId) {
    throw forbidden('Only project owners or the reporter can delete this task');
  }
  await Comment.deleteMany({ task: task._id });
  await task.deleteOne();
  await recordActivity({
    project: project._id,
    actor: userId,
    type: 'task.deleted',
    task: { _id: task._id, key: taskKey(project, task.number), title: task.title },
  });
}

export { requireTaskAccess };
