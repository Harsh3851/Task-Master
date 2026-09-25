import { DEMO_USER_EMAIL, demoSeed, orderBetween, type TaskStatus } from '@taskmaster/shared';
import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { config } from '../config/env';
import { logger } from '../lib/logger';
import { Activity } from '../models/Activity';
import { Comment } from '../models/Comment';
import { Project } from '../models/Project';
import { RefreshToken } from '../models/RefreshToken';
import { Task } from '../models/Task';
import { User } from '../models/User';

const DAY = 86_400_000;
const daysAgo = (n: number, hour = 10) => {
  const d = new Date(Date.now() - n * DAY);
  d.setHours(hour, (n * 7) % 60, 0, 0);
  return d;
};
const dueDate = (inDays: number) => {
  const d = new Date(Date.now() + inDays * DAY);
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
};

/**
 * Loads the shared demo workspace (users, projects, ~35 tasks, comments and
 * activity history) into MongoDB. With `reset`, demo users and everything in
 * their projects are removed first.
 */
export async function seedDemoWorkspace({ reset = false } = {}): Promise<void> {
  const emails = demoSeed.users.map((u) => u.email);
  if (reset) {
    const existing = await User.find({ email: { $in: emails } }).select('_id');
    const ids = existing.map((u) => u._id);
    const projects = await Project.find({ owner: { $in: ids } }).select('_id');
    const projectIds = projects.map((p) => p._id);
    await Promise.all([
      Task.deleteMany({ project: { $in: projectIds } }),
      Comment.deleteMany({ project: { $in: projectIds } }),
      Activity.deleteMany({ project: { $in: projectIds } }),
      Project.deleteMany({ _id: { $in: projectIds } }),
      RefreshToken.deleteMany({ user: { $in: ids } }),
      User.deleteMany({ _id: { $in: ids } }),
    ]);
  }

  const rounds = config.NODE_ENV === 'test' ? 4 : 10;
  const userIds = new Map<string, Types.ObjectId>();
  for (const u of demoSeed.users) {
    const doc = await User.create({
      name: u.name,
      email: u.email,
      passwordHash: await bcrypt.hash(u.password, rounds),
      avatarColor: u.avatarColor,
      isDemo: true,
    });
    userIds.set(u.ref, doc._id);
  }
  const uid = (ref: string) => userIds.get(ref)!;

  for (const p of demoSeed.projects) {
    const labelIds = new Map(p.labels.map((l) => [l.ref, new Types.ObjectId()]));
    const createdAt = daysAgo(p.createdDaysAgo, 9);
    const project = new Project({
      name: p.name,
      key: p.key,
      description: p.description,
      color: p.color,
      owner: uid(p.owner),
      members: p.members.map((m) => ({ user: uid(m.user), role: m.role, joinedAt: createdAt })),
      labels: p.labels.map((l) => ({ _id: labelIds.get(l.ref), name: l.name, color: l.color })),
      taskSeq: p.tasks.length,
      createdAt,
      updatedAt: createdAt,
    });
    await project.save({ timestamps: false });

    const lastOrder = new Map<TaskStatus, number>();
    const activities: Record<string, unknown>[] = [];

    for (const [i, t] of p.tasks.entries()) {
      const number = i + 1;
      const key = `${p.key}-${number}`;
      const created = daysAgo(t.createdDaysAgo, 9 + (i % 8));
      const completedAt = t.status === 'done' ? daysAgo(t.completedDaysAgo ?? 0, 16) : null;
      const order = orderBetween(lastOrder.get(t.status), null);
      lastOrder.set(t.status, order);
      const taskId = new Types.ObjectId();
      const comments = t.comments ?? [];
      const updatedAt = new Date(
        Math.max(
          created.getTime(),
          completedAt?.getTime() ?? 0,
          ...comments.map((c) => daysAgo(c.daysAgo, 14).getTime()),
          ...(t.history ?? []).map((h) => daysAgo(h.daysAgo, 12).getTime()),
        ),
      );

      await new Task({
        _id: taskId,
        project: project._id,
        number,
        title: t.title,
        description: t.description,
        status: t.status,
        priority: t.priority,
        assignee: t.assignee ? uid(t.assignee) : null,
        reporter: uid(t.reporter),
        labels: t.labels.map((l) => labelIds.get(l)!),
        dueDate: t.dueInDays === null ? null : dueDate(t.dueInDays),
        estimate: t.estimate,
        checklist: t.checklist ?? [],
        order,
        completedAt,
        commentCount: comments.length,
        createdAt: created,
        updatedAt,
      }).save({ timestamps: false });

      const ref = { task: taskId, taskKey: key, taskTitle: t.title, project: project._id };
      activities.push({
        ...ref,
        actor: uid(t.reporter),
        type: 'task.created',
        changes: [],
        createdAt: created,
      });
      for (const h of t.history ?? []) {
        activities.push({
          ...ref,
          actor: uid(h.by),
          type: 'task.moved',
          changes: [{ field: 'status', from: h.from, to: h.to }],
          createdAt: daysAgo(h.daysAgo, 12),
        });
      }
      if (t.status === 'done' && !t.history?.length && completedAt) {
        activities.push({
          ...ref,
          actor: uid(t.assignee ?? t.reporter),
          type: 'task.moved',
          changes: [{ field: 'status', from: 'in_review', to: 'done' }],
          createdAt: completedAt,
        });
      }
      for (const c of comments) {
        const at = daysAgo(c.daysAgo, 14);
        await new Comment({
          task: taskId,
          project: project._id,
          author: uid(c.author),
          body: c.body,
          createdAt: at,
          updatedAt: at,
        }).save({ timestamps: false });
        activities.push({
          ...ref,
          actor: uid(c.author),
          type: 'comment.added',
          changes: [{ field: 'comment', from: null, to: c.body.slice(0, 140) }],
          createdAt: at,
        });
      }
    }
    await Activity.insertMany(activities);
  }
  logger.info('Demo workspace seeded');
}

/** Seeds the demo workspace if the demo user does not exist yet. */
export async function ensureDemoWorkspace(): Promise<void> {
  if (await User.exists({ email: DEMO_USER_EMAIL })) return;
  await seedDemoWorkspace();
}
