import {
  demoSeed,
  orderBetween,
  toISODate,
  addDays,
  type ActivityChange,
  type ActivityType,
  type ChecklistItem,
  type Label,
  type ProjectRole,
  type TaskPriority,
  type TaskStatus,
} from '@taskmaster/shared';

/* Normalised records persisted in localStorage (the "tables" of the demo DB). */

export interface DemoUser {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  passwordHash: string;
  createdAt: string;
}

export interface DemoProject {
  id: string;
  name: string;
  key: string;
  description: string;
  color: string;
  ownerId: string;
  members: { userId: string; role: ProjectRole; joinedAt: string }[];
  labels: Label[];
  taskSeq: number;
  createdAt: string;
  updatedAt: string;
}

export interface DemoTask {
  id: string;
  projectId: string;
  number: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  reporterId: string;
  labels: string[];
  dueDate: string | null;
  estimate: number | null;
  checklist: ChecklistItem[];
  order: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoComment {
  id: string;
  taskId: string;
  projectId: string;
  authorId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface DemoActivity {
  id: string;
  projectId: string;
  taskId: string | null;
  taskKey: string | null;
  taskTitle: string | null;
  actorId: string;
  type: ActivityType;
  changes: ActivityChange[];
  createdAt: string;
}

export interface DemoDB {
  version: number;
  users: DemoUser[];
  projects: DemoProject[];
  tasks: DemoTask[];
  comments: DemoComment[];
  activity: DemoActivity[];
  sessionUserId: string | null;
}

export const DB_VERSION = 1;
export const STORAGE_KEY = 'taskmaster-demo-db';

export function uid(): string {
  const bytes = new Uint8Array(9);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, 16);
}

/** SHA-256 when WebCrypto is available (HTTPS / localhost); a simple hash otherwise. */
export async function hashPassword(email: string, password: string): Promise<string> {
  const input = `taskmaster:${email.toLowerCase()}:${password}`;
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const digest = await subtle.digest('SHA-256', new TextEncoder().encode(input));
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 5381;
  for (let i = 0; i < input.length; i += 1) h = (h * 33) ^ input.charCodeAt(i);
  return `djb2:${(h >>> 0).toString(16)}`;
}

/** Builds a fresh demo database from the shared seed, with dates relative to `now`. */
export async function buildSeedDB(now: Date = new Date()): Promise<DemoDB> {
  const at = (daysAgo: number, hour: number) => {
    const d = addDays(now, -daysAgo);
    d.setHours(hour, (daysAgo * 7) % 60, 0, 0);
    return d.toISOString();
  };

  const userIds = new Map<string, string>();
  const users: DemoUser[] = [];
  for (const u of demoSeed.users) {
    const id = uid();
    userIds.set(u.ref, id);
    users.push({
      id,
      name: u.name,
      email: u.email,
      avatarColor: u.avatarColor,
      passwordHash: await hashPassword(u.email, u.password),
      createdAt: at(40, 9),
    });
  }
  const user = (ref: string) => userIds.get(ref)!;

  const projects: DemoProject[] = [];
  const tasks: DemoTask[] = [];
  const comments: DemoComment[] = [];
  const activity: DemoActivity[] = [];

  for (const p of demoSeed.projects) {
    const projectId = uid();
    const labelIds = new Map(p.labels.map((l) => [l.ref, uid()]));
    const createdAt = at(p.createdDaysAgo, 9);
    projects.push({
      id: projectId,
      name: p.name,
      key: p.key,
      description: p.description,
      color: p.color,
      ownerId: user(p.owner),
      members: p.members.map((m) => ({ userId: user(m.user), role: m.role, joinedAt: createdAt })),
      labels: p.labels.map((l) => ({ id: labelIds.get(l.ref)!, name: l.name, color: l.color })),
      taskSeq: p.tasks.length,
      createdAt,
      updatedAt: createdAt,
    });

    const lastOrder = new Map<TaskStatus, number>();
    p.tasks.forEach((t, i) => {
      const id = uid();
      const number = i + 1;
      const key = `${p.key}-${number}`;
      const created = at(t.createdDaysAgo, 9 + (i % 8));
      const completedAt = t.status === 'done' ? at(t.completedDaysAgo ?? 0, 16) : null;
      const order = orderBetween(lastOrder.get(t.status), null);
      lastOrder.set(t.status, order);
      const events: string[] = [created];

      const ref = { projectId, taskId: id, taskKey: key, taskTitle: t.title };
      activity.push({
        id: uid(),
        ...ref,
        actorId: user(t.reporter),
        type: 'task.created',
        changes: [],
        createdAt: created,
      });
      for (const h of t.history ?? []) {
        const when = at(h.daysAgo, 12);
        events.push(when);
        activity.push({
          id: uid(),
          ...ref,
          actorId: user(h.by),
          type: 'task.moved',
          changes: [{ field: 'status', from: h.from, to: h.to }],
          createdAt: when,
        });
      }
      if (completedAt && !t.history?.length) {
        events.push(completedAt);
        activity.push({
          id: uid(),
          ...ref,
          actorId: user(t.assignee ?? t.reporter),
          type: 'task.moved',
          changes: [{ field: 'status', from: 'in_review', to: 'done' }],
          createdAt: completedAt,
        });
      }
      for (const c of t.comments ?? []) {
        const when = at(c.daysAgo, 14);
        events.push(when);
        comments.push({
          id: uid(),
          taskId: id,
          projectId,
          authorId: user(c.author),
          body: c.body,
          createdAt: when,
          updatedAt: when,
        });
        activity.push({
          id: uid(),
          ...ref,
          actorId: user(c.author),
          type: 'comment.added',
          changes: [{ field: 'comment', from: null, to: c.body.slice(0, 140) }],
          createdAt: when,
        });
      }

      tasks.push({
        id,
        projectId,
        number,
        title: t.title,
        description: t.description,
        status: t.status,
        priority: t.priority,
        assigneeId: t.assignee ? user(t.assignee) : null,
        reporterId: user(t.reporter),
        labels: t.labels.map((l) => labelIds.get(l)!),
        dueDate: t.dueInDays === null ? null : toISODate(addDays(now, t.dueInDays)),
        estimate: t.estimate,
        checklist: (t.checklist ?? []).map((c) => ({ id: uid(), ...c })),
        order,
        completedAt,
        createdAt: created,
        updatedAt: events.sort().at(-1)!,
      });
    });
  }

  return { version: DB_VERSION, users, projects, tasks, comments, activity, sessionUserId: null };
}

/**
 * localStorage-backed persistence. Falls back to memory when storage is not
 * available (private mode, blocked cookies) so the demo still works.
 */
export class DemoStore {
  private memory: DemoDB | null = null;
  private ready: Promise<void> | null = null;

  constructor(private readonly storage: Storage | null = safeLocalStorage()) {}

  private async init(): Promise<void> {
    const stored = this.readStorage();
    this.memory = stored && stored.version === DB_VERSION ? stored : await buildSeedDB();
    this.persist();
  }

  async read(): Promise<DemoDB> {
    this.ready ??= this.init();
    await this.ready;
    return this.memory!;
  }

  async write(db: DemoDB): Promise<void> {
    this.memory = db;
    this.persist();
  }

  /** Restores the original demo data (keeps nothing). */
  async reset(): Promise<DemoDB> {
    this.memory = await buildSeedDB();
    this.ready = Promise.resolve();
    this.persist();
    return this.memory;
  }

  private readStorage(): DemoDB | null {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as DemoDB) : null;
    } catch {
      return null;
    }
  }

  private persist() {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.memory));
    } catch {
      // Quota exceeded or storage disabled: keep working in memory.
    }
  }
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}
