import {
  toUTCISODate,
  type Activity as ActivityDTO,
  type ActivityChange,
  type ActivityType,
  type AuthUser,
  type Comment as CommentDTO,
  type Project as ProjectDTO,
  type ProjectRole,
  type Task as TaskDTO,
  type TaskPriority,
  type TaskStatus,
  type UserSummary,
} from '@taskmaster/shared';
import type { Types } from 'mongoose';
import type { PopulatedUser } from '../models/User';

/**
 * Mappers from (lean, populated) Mongo documents to the public DTOs defined
 * in @taskmaster/shared. Keeping this explicit means internal fields such as
 * password hashes or version keys can never leak into a response.
 */

type Id = Types.ObjectId | string;
const id = (v: Id) => String(v);
const iso = (d: Date | string) => new Date(d).toISOString();

const DELETED_USER: UserSummary = {
  id: 'deleted',
  name: 'Deleted user',
  email: '',
  avatarColor: '#94a3b8',
};

export function toUserSummary(u: PopulatedUser | null | undefined): UserSummary {
  if (!u || !('name' in u)) return DELETED_USER;
  return { id: id(u._id), name: u.name, email: u.email, avatarColor: u.avatarColor };
}

export function toAuthUser(u: PopulatedUser & { createdAt: Date }): AuthUser {
  return { ...toUserSummary(u), createdAt: iso(u.createdAt) };
}

export interface LeanProject {
  _id: Id;
  name: string;
  key: string;
  description: string;
  color: string;
  members: { user: PopulatedUser; role: ProjectRole; joinedAt: Date }[];
  labels: { _id: Id; name: string; color: string }[];
  createdAt: Date;
  updatedAt: Date;
}

export function toProjectDTO(p: LeanProject, viewerId: string, openTaskCount = 0): ProjectDTO {
  const members = p.members.map((m) => ({
    user: toUserSummary(m.user),
    role: m.role,
    joinedAt: iso(m.joinedAt),
  }));
  return {
    id: id(p._id),
    name: p.name,
    key: p.key,
    description: p.description ?? '',
    color: p.color,
    members,
    labels: p.labels.map((l) => ({ id: id(l._id), name: l.name, color: l.color })),
    myRole: members.find((m) => m.user.id === viewerId)?.role ?? 'member',
    openTaskCount,
    createdAt: iso(p.createdAt),
    updatedAt: iso(p.updatedAt),
  };
}

export interface LeanTask {
  _id: Id;
  project: Id;
  number: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: PopulatedUser | null;
  reporter: PopulatedUser;
  labels: Id[];
  dueDate: Date | null;
  estimate: number | null;
  checklist: { _id: Id; text: string; done: boolean }[];
  order: number;
  completedAt: Date | null;
  commentCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export function toTaskDTO(t: LeanTask, projectKey: string): TaskDTO {
  return {
    id: id(t._id),
    projectId: id(t.project),
    number: t.number,
    key: `${projectKey}-${t.number}`,
    title: t.title,
    description: t.description ?? '',
    status: t.status,
    priority: t.priority,
    assignee: t.assignee ? toUserSummary(t.assignee) : null,
    reporter: toUserSummary(t.reporter),
    labels: (t.labels ?? []).map(id),
    dueDate: t.dueDate ? toUTCISODate(new Date(t.dueDate)) : null,
    estimate: t.estimate ?? null,
    checklist: (t.checklist ?? []).map((c) => ({ id: id(c._id), text: c.text, done: c.done })),
    order: t.order,
    completedAt: t.completedAt ? iso(t.completedAt) : null,
    commentCount: t.commentCount ?? 0,
    createdAt: iso(t.createdAt),
    updatedAt: iso(t.updatedAt),
  };
}

export interface LeanComment {
  _id: Id;
  task: Id;
  author: PopulatedUser;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

export function toCommentDTO(c: LeanComment): CommentDTO {
  return {
    id: id(c._id),
    taskId: id(c.task),
    author: toUserSummary(c.author),
    body: c.body,
    createdAt: iso(c.createdAt),
    updatedAt: iso(c.updatedAt),
  };
}

export interface LeanActivity {
  _id: Id;
  project: Id;
  task: Id | null;
  taskKey: string | null;
  taskTitle: string | null;
  actor: PopulatedUser;
  type: ActivityType;
  changes: ActivityChange[];
  createdAt: Date;
}

export function toActivityDTO(a: LeanActivity): ActivityDTO {
  return {
    id: id(a._id),
    projectId: id(a.project),
    taskId: a.task ? id(a.task) : null,
    taskKey: a.taskKey,
    taskTitle: a.taskTitle,
    actor: toUserSummary(a.actor),
    type: a.type,
    changes: (a.changes ?? []).map((c) => ({
      field: c.field,
      from: c.from ?? null,
      to: c.to ?? null,
    })),
    createdAt: iso(a.createdAt),
  };
}
