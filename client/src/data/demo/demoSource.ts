import {
  addMemberSchema,
  AVATAR_COLORS,
  commentSchema,
  compareTasks,
  computeDashboard,
  createProjectSchema,
  createTaskSchema,
  DEMO_USER_EMAIL,
  diffTaskSnapshots,
  labelSchema,
  LABEL_COLORS,
  loginSchema,
  matchesTaskFilters,
  moveTaskSchema,
  needsRebalance,
  orderBetween,
  rebalancedOrders,
  registerSchema,
  updateProjectSchema,
  updateTaskSchema,
  type Activity,
  type ActivityChange,
  type ActivityType,
  type AuthUser,
  type Comment,
  type Project,
  type ProjectRole,
  type Task,
  type TaskSnapshot,
  type TaskStatus,
  type UserSummary,
} from '@taskmaster/shared';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import { ApiError } from '../errors';
import type { DataSource } from '../source';
import {
  DemoStore,
  hashPassword,
  uid,
  type DemoDB,
  type DemoProject,
  type DemoTask,
} from './store';

interface Options {
  store?: DemoStore;
  /** Simulated network latency in ms (keeps loading and optimistic states honest). */
  latency?: number;
}

const forbidden = (message = 'You do not have permission to do this') =>
  new ApiError(403, 'FORBIDDEN', message);
const notFound = (what: string) => new ApiError(404, 'NOT_FOUND', `${what} not found`);
const badRequest = (message: string) => new ApiError(400, 'BAD_REQUEST', message);

function parse<T extends ZodTypeAny>(schema: T, input: unknown): z.output<T> {
  try {
    return schema.parse(input);
  } catch (err) {
    if (err instanceof ZodError) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        err.issues[0]?.message ?? 'Invalid request',
        err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      );
    }
    throw err;
  }
}

/**
 * In-browser implementation of the API used for the GitHub Pages demo. It
 * mirrors the server's business rules: RBAC, validation (same zod schemas),
 * fractional ordering, activity logging and dashboard numbers.
 */
export function createDemoSource({
  store = new DemoStore(),
  latency = 180,
}: Options = {}): DataSource {
  const expired = new Set<() => void>();
  const wait = () =>
    latency > 0
      ? new Promise((r) => setTimeout(r, latency * (0.6 + Math.random() * 0.8)))
      : Promise.resolve();

  /** Runs `fn` against the DB as the signed-in user, persisting any changes. */
  async function tx<T>(fn: (db: DemoDB, userId: string) => T | Promise<T>): Promise<T> {
    await wait();
    const db = structuredClone(await store.read());
    if (!db.sessionUserId || !db.users.some((u) => u.id === db.sessionUserId)) {
      expired.forEach((l) => l());
      throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const result = await fn(db, db.sessionUserId);
    await store.write(db);
    return result;
  }

  /* ------------------------------------------------------------ mapping */

  const summary = (db: DemoDB, id: string | null): UserSummary | null => {
    if (!id) return null;
    const u = db.users.find((x) => x.id === id);
    return u
      ? { id: u.id, name: u.name, email: u.email, avatarColor: u.avatarColor }
      : { id, name: 'Deleted user', email: '', avatarColor: '#94a3b8' };
  };

  const authUser = (db: DemoDB, id: string): AuthUser => {
    const u = db.users.find((x) => x.id === id)!;
    return { ...summary(db, id)!, createdAt: u.createdAt };
  };

  const toTask = (db: DemoDB, t: DemoTask): Task => {
    const project = db.projects.find((p) => p.id === t.projectId)!;
    const { assigneeId, reporterId, ...rest } = t;
    return {
      ...rest,
      key: `${project.key}-${t.number}`,
      assignee: summary(db, assigneeId),
      reporter: summary(db, reporterId)!,
      commentCount: db.comments.filter((c) => c.taskId === t.id).length,
    };
  };

  const toProject = (db: DemoDB, p: DemoProject, viewerId: string): Project => ({
    id: p.id,
    name: p.name,
    key: p.key,
    description: p.description,
    color: p.color,
    members: p.members.map((m) => ({
      user: summary(db, m.userId)!,
      role: m.role,
      joinedAt: m.joinedAt,
    })),
    labels: p.labels,
    myRole: p.members.find((m) => m.userId === viewerId)?.role ?? 'member',
    openTaskCount: db.tasks.filter((t) => t.projectId === p.id && t.status !== 'done').length,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  });

  const toActivity = (db: DemoDB, a: DemoDB['activity'][number]): Activity => {
    const { actorId, ...rest } = a;
    return { ...rest, actor: summary(db, actorId)! };
  };

  /* --------------------------------------------------------------- rules */

  function membership(db: DemoDB, projectId: string, userId: string, required?: ProjectRole) {
    const project = db.projects.find((p) => p.id === projectId);
    if (!project) throw notFound('Project');
    const member = project.members.find((m) => m.userId === userId);
    if (!member) throw forbidden('You are not a member of this project');
    if (required === 'owner' && member.role !== 'owner') {
      throw forbidden('Only project owners can do this');
    }
    return { project, role: member.role };
  }

  function taskAccess(db: DemoDB, taskId: string, userId: string) {
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task) throw notFound('Task');
    return { task, ...membership(db, task.projectId, userId) };
  }

  function log(
    db: DemoDB,
    projectId: string,
    actorId: string,
    type: ActivityType,
    task: DemoTask | null,
    changes: ActivityChange[] = [],
  ) {
    const project = db.projects.find((p) => p.id === projectId);
    db.activity.push({
      id: uid(),
      projectId,
      taskId: task?.id ?? null,
      taskKey: task && project ? `${project.key}-${task.number}` : null,
      taskTitle: task?.title ?? null,
      actorId,
      type,
      changes,
      createdAt: new Date().toISOString(),
    });
  }

  const snapshot = (db: DemoDB, t: DemoTask, p: DemoProject): TaskSnapshot => ({
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    assignee: summary(db, t.assigneeId)?.name ?? null,
    labels: t.labels.map((l) => p.labels.find((x) => x.id === l)?.name ?? 'Unknown'),
    dueDate: t.dueDate,
    estimate: t.estimate,
    checklist: t.checklist.map((c) => ({ text: c.text, done: c.done })),
  });

  const column = (db: DemoDB, projectId: string, status: TaskStatus, exclude?: string) =>
    db.tasks
      .filter((t) => t.projectId === projectId && t.status === status && t.id !== exclude)
      .sort((a, b) => a.order - b.order);

  const bottomOrder = (db: DemoDB, projectId: string, status: TaskStatus) =>
    orderBetween(column(db, projectId, status).at(-1)?.order, null);

  function assertAssignee(p: DemoProject, id: string | null | undefined) {
    if (id && !p.members.some((m) => m.userId === id)) {
      throw badRequest('Assignee must be a member of the project');
    }
  }
  function assertLabels(p: DemoProject, labels: string[] | undefined) {
    if (labels?.some((l) => !p.labels.some((x) => x.id === l))) {
      throw badRequest('Unknown label for this project');
    }
  }

  /* ---------------------------------------------------------- the source */

  return {
    mode: 'demo',

    async resetDemo() {
      const db = await store.reset();
      const demoUser = db.users.find((u) => u.email === DEMO_USER_EMAIL)!;
      await store.write({ ...db, sessionUserId: demoUser.id });
    },

    auth: {
      async restore() {
        const db = await store.read();
        return db.sessionUserId && db.users.some((u) => u.id === db.sessionUserId)
          ? authUser(db, db.sessionUserId)
          : null;
      },
      async login(input) {
        await wait();
        const { email, password } = parse(loginSchema, input);
        const db = await store.read();
        const user = db.users.find((u) => u.email === email);
        if (!user || user.passwordHash !== (await hashPassword(email, password))) {
          throw new ApiError(401, 'UNAUTHORIZED', 'Invalid email or password');
        }
        await store.write({ ...db, sessionUserId: user.id });
        return authUser(db, user.id);
      },
      async register(input) {
        await wait();
        const data = parse(registerSchema, input);
        const db = await store.read();
        if (db.users.some((u) => u.email === data.email)) {
          throw new ApiError(409, 'CONFLICT', 'An account with this email already exists');
        }
        const id = uid();
        db.users.push({
          id,
          name: data.name,
          email: data.email,
          avatarColor: AVATAR_COLORS[db.users.length % AVATAR_COLORS.length],
          passwordHash: await hashPassword(data.email, data.password),
          createdAt: new Date().toISOString(),
        });
        await store.write({ ...db, sessionUserId: id });
        return authUser(db, id);
      },
      async demo() {
        await wait();
        const db = await store.read();
        const user =
          db.users.find((u) => u.email === DEMO_USER_EMAIL) ??
          (await store.reset()).users.find((u) => u.email === DEMO_USER_EMAIL)!;
        const current = await store.read();
        await store.write({ ...current, sessionUserId: user.id });
        return authUser(current, user.id);
      },
      async logout() {
        const db = await store.read();
        await store.write({ ...db, sessionUserId: null });
      },
      onExpired(listener) {
        expired.add(listener);
        return () => void expired.delete(listener);
      },
    },

    projects: {
      list: () =>
        tx((db, me) =>
          db.projects
            .filter((p) => p.members.some((m) => m.userId === me))
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
            .map((p) => toProject(db, p, me)),
        ),
      get: (id) => tx((db, me) => toProject(db, membership(db, id, me).project, me)),
      create: (input) =>
        tx((db, me) => {
          const data = parse(createProjectSchema, input);
          const clash = db.projects.some(
            (p) => p.key === data.key && p.members.some((m) => m.userId === me),
          );
          if (clash)
            throw new ApiError(
              409,
              'CONFLICT',
              `You already have a project with the key ${data.key}`,
            );
          const now = new Date().toISOString();
          const project: DemoProject = {
            id: uid(),
            name: data.name,
            key: data.key,
            description: data.description,
            color: data.color ?? LABEL_COLORS[0],
            ownerId: me,
            members: [{ userId: me, role: 'owner', joinedAt: now }],
            labels: [
              { id: uid(), name: 'Bug', color: '#ef4444' },
              { id: uid(), name: 'Feature', color: '#6366f1' },
              { id: uid(), name: 'Improvement', color: '#10b981' },
            ],
            taskSeq: 0,
            createdAt: now,
            updatedAt: now,
          };
          db.projects.push(project);
          log(db, project.id, me, 'project.created', null);
          return toProject(db, project, me);
        }),
      update: (id, input) =>
        tx((db, me) => {
          const data = parse(updateProjectSchema, input);
          const { project } = membership(db, id, me, 'owner');
          Object.assign(project, data, { updatedAt: new Date().toISOString() });
          return toProject(db, project, me);
        }),
      remove: (id) =>
        tx((db, me) => {
          membership(db, id, me, 'owner');
          db.projects = db.projects.filter((p) => p.id !== id);
          db.tasks = db.tasks.filter((t) => t.projectId !== id);
          db.comments = db.comments.filter((c) => c.projectId !== id);
          db.activity = db.activity.filter((a) => a.projectId !== id);
        }),
      addMember: (id, input) =>
        tx((db, me) => {
          const data = parse(addMemberSchema, input);
          const { project } = membership(db, id, me, 'owner');
          const user = db.users.find((u) => u.email === data.email);
          if (!user) {
            throw new ApiError(
              404,
              'USER_NOT_FOUND',
              'No user with that email. Ask them to sign up first.',
            );
          }
          if (project.members.some((m) => m.userId === user.id)) {
            throw new ApiError(409, 'CONFLICT', 'That user is already a member');
          }
          project.members.push({
            userId: user.id,
            role: data.role,
            joinedAt: new Date().toISOString(),
          });
          log(db, id, me, 'member.added', null, [{ field: 'member', from: null, to: user.name }]);
          return toProject(db, project, me);
        }),
      updateMember: (id, userId, role) =>
        tx((db, me) => {
          const { project } = membership(db, id, me, 'owner');
          const member = project.members.find((m) => m.userId === userId);
          if (!member) throw notFound('Member');
          const owners = project.members.filter((m) => m.role === 'owner').length;
          if (member.role === 'owner' && role !== 'owner' && owners === 1) {
            throw badRequest('A project needs at least one owner');
          }
          member.role = role;
          return toProject(db, project, me);
        }),
      removeMember: (id, userId) =>
        tx((db, me) => {
          const { project, role } = membership(db, id, me);
          if (role !== 'owner' && userId !== me) throw forbidden('Only project owners can do this');
          const member = project.members.find((m) => m.userId === userId);
          if (!member) throw notFound('Member');
          const owners = project.members.filter((m) => m.role === 'owner').length;
          if (member.role === 'owner' && owners === 1) {
            throw badRequest('A project needs at least one owner');
          }
          project.members = project.members.filter((m) => m.userId !== userId);
          db.tasks.forEach((t) => {
            if (t.projectId === id && t.assigneeId === userId) t.assigneeId = null;
          });
          log(db, id, me, 'member.removed', null, [
            { field: 'member', from: summary(db, userId)?.name ?? null, to: null },
          ]);
        }),
      createLabel: (id, input) =>
        tx((db, me) => {
          const data = parse(labelSchema, input);
          const { project } = membership(db, id, me, 'owner');
          if (project.labels.some((l) => l.name.toLowerCase() === data.name.toLowerCase())) {
            throw new ApiError(409, 'CONFLICT', 'A label with that name already exists');
          }
          project.labels.push({ id: uid(), ...data });
          return toProject(db, project, me);
        }),
      deleteLabel: (id, labelId) =>
        tx((db, me) => {
          const { project } = membership(db, id, me, 'owner');
          if (!project.labels.some((l) => l.id === labelId)) throw notFound('Label');
          project.labels = project.labels.filter((l) => l.id !== labelId);
          db.tasks.forEach((t) => {
            if (t.projectId === id) t.labels = t.labels.filter((l) => l !== labelId);
          });
          return toProject(db, project, me);
        }),
      activity: (id) =>
        tx((db, me) => {
          membership(db, id, me);
          return db.activity
            .filter((a) => a.projectId === id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .slice(0, 50)
            .map((a) => toActivity(db, a));
        }),
      dashboard: (id) =>
        tx((db, me) => {
          const { project } = membership(db, id, me);
          const tasks = db.tasks.filter((t) => t.projectId === id).map((t) => toTask(db, t));
          const members = project.members.map((m) => summary(db, m.userId)!);
          const recentActivity = db.activity
            .filter((a) => a.projectId === id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .slice(0, 12)
            .map((a) => toActivity(db, a));
          return { ...computeDashboard(tasks, members), recentActivity };
        }),
    },

    tasks: {
      list: (projectId, filters = {}) =>
        tx((db, me) => {
          membership(db, projectId, me);
          return db.tasks
            .filter((t) => t.projectId === projectId)
            .map((t) => toTask(db, t))
            .filter((t) => matchesTaskFilters(t, filters, { userId: me }))
            .sort((a, b) => compareTasks(a, b, filters.sort, filters.dir));
        }),
      mine: (filters = {}) =>
        tx((db, me) => {
          const projects = db.projects.filter((p) => p.members.some((m) => m.userId === me));
          return db.tasks
            .filter((t) => t.assigneeId === me && projects.some((p) => p.id === t.projectId))
            .map((t) => {
              const p = projects.find((x) => x.id === t.projectId)!;
              return {
                ...toTask(db, t),
                project: { id: p.id, name: p.name, key: p.key, color: p.color },
              };
            })
            .filter((t) =>
              matchesTaskFilters(t, { ...filters, assignee: undefined }, { userId: me }),
            )
            .sort((a, b) => compareTasks(a, b, filters.sort ?? 'dueDate', filters.dir));
        }),
      get: (id) => tx((db, me) => toTask(db, taskAccess(db, id, me).task)),
      create: (projectId, input) =>
        tx((db, me) => {
          const data = parse(createTaskSchema, input);
          const { project } = membership(db, projectId, me);
          assertAssignee(project, data.assigneeId);
          assertLabels(project, data.labels);
          project.taskSeq += 1;
          const now = new Date().toISOString();
          const task: DemoTask = {
            id: uid(),
            projectId,
            number: project.taskSeq,
            title: data.title,
            description: data.description,
            status: data.status,
            priority: data.priority,
            assigneeId: data.assigneeId,
            reporterId: me,
            labels: data.labels,
            dueDate: data.dueDate,
            estimate: data.estimate,
            checklist: data.checklist.map((c) => ({ id: uid(), text: c.text, done: c.done })),
            order: bottomOrder(db, projectId, data.status),
            completedAt: data.status === 'done' ? now : null,
            createdAt: now,
            updatedAt: now,
          };
          db.tasks.push(task);
          log(db, projectId, me, 'task.created', task);
          return toTask(db, task);
        }),
      update: (id, input) =>
        tx((db, me) => {
          const data = parse(updateTaskSchema, input);
          const { task, project } = taskAccess(db, id, me);
          if (data.assigneeId !== undefined) assertAssignee(project, data.assigneeId);
          assertLabels(project, data.labels);
          const before = snapshot(db, task, project);
          const previousStatus = task.status;
          const { assigneeId, checklist, ...rest } = data;
          Object.assign(task, rest);
          if (assigneeId !== undefined) task.assigneeId = assigneeId;
          if (checklist) {
            task.checklist = checklist.map((c) => ({
              id: c.id ?? uid(),
              text: c.text,
              done: c.done,
            }));
          }
          if (data.status && data.status !== previousStatus) {
            task.order = bottomOrder(db, project.id, data.status);
            task.completedAt = data.status === 'done' ? new Date().toISOString() : null;
          }
          task.updatedAt = new Date().toISOString();
          const changes = diffTaskSnapshots(before, snapshot(db, task, project));
          if (changes.length) log(db, project.id, me, 'task.updated', task, changes);
          return toTask(db, task);
        }),
      move: (id, input) =>
        tx((db, me) => {
          const data = parse(moveTaskSchema, input);
          const { task, project } = taskAccess(db, id, me);
          const neighbour = (nid: string | null | undefined) => {
            if (!nid) return null;
            const n = db.tasks.find(
              (t) => t.id === nid && t.projectId === project.id && t.status === data.status,
            );
            if (!n || nid === id) throw badRequest('Neighbour task must be in the target column');
            return n;
          };
          const prev = neighbour(data.prevId);
          const next = neighbour(data.nextId);
          if (needsRebalance(prev?.order, next?.order)) {
            const col = column(db, project.id, data.status, id);
            const orders = rebalancedOrders(col.length);
            col.forEach((t, i) => (t.order = orders[i]));
          }
          const from = task.status;
          task.order =
            prev || next
              ? orderBetween(prev?.order, next?.order)
              : bottomOrder(db, project.id, data.status);
          if (from !== data.status) {
            task.status = data.status;
            task.completedAt = data.status === 'done' ? new Date().toISOString() : null;
            log(db, project.id, me, 'task.moved', task, [
              { field: 'status', from, to: data.status },
            ]);
          }
          task.updatedAt = new Date().toISOString();
          return toTask(db, task);
        }),
      remove: (id) =>
        tx((db, me) => {
          const { task, project, role } = taskAccess(db, id, me);
          if (role !== 'owner' && task.reporterId !== me) {
            throw forbidden('Only project owners or the reporter can delete this task');
          }
          db.tasks = db.tasks.filter((t) => t.id !== id);
          db.comments = db.comments.filter((c) => c.taskId !== id);
          log(db, project.id, me, 'task.deleted', task);
        }),
      activity: (id) =>
        tx((db, me) => {
          taskAccess(db, id, me);
          return db.activity
            .filter((a) => a.taskId === id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .map((a) => toActivity(db, a));
        }),
      comments: (id) =>
        tx((db, me) => {
          taskAccess(db, id, me);
          return db.comments
            .filter((c) => c.taskId === id)
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
            .map((c): Comment => ({
              id: c.id,
              taskId: c.taskId,
              author: summary(db, c.authorId)!,
              body: c.body,
              createdAt: c.createdAt,
              updatedAt: c.updatedAt,
            }));
        }),
      addComment: (id, body) =>
        tx((db, me) => {
          const data = parse(commentSchema, { body });
          const { task, project } = taskAccess(db, id, me);
          const now = new Date().toISOString();
          const comment = {
            id: uid(),
            taskId: id,
            projectId: project.id,
            authorId: me,
            body: data.body,
            createdAt: now,
            updatedAt: now,
          };
          db.comments.push(comment);
          log(db, project.id, me, 'comment.added', task, [
            { field: 'comment', from: null, to: data.body.slice(0, 140) },
          ]);
          return { ...comment, author: summary(db, me)! };
        }),
      deleteComment: (commentId) =>
        tx((db, me) => {
          const comment = db.comments.find((c) => c.id === commentId);
          if (!comment) throw notFound('Comment');
          const { role } = membership(db, comment.projectId, me);
          if (role !== 'owner' && comment.authorId !== me) {
            throw forbidden('You can only delete your own comments');
          }
          db.comments = db.comments.filter((c) => c.id !== commentId);
        }),
    },
  };
}
