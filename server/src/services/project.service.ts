import {
  LABEL_COLORS,
  type AddMemberInput,
  type CreateProjectInput,
  type LabelInput,
  type Project as ProjectDTO,
  type ProjectRole,
  type UpdateProjectInput,
} from '@taskmaster/shared';
import { Types } from 'mongoose';
import { AppError, badRequest, conflict, forbidden, notFound } from '../lib/errors';
import { toProjectDTO, type LeanProject } from '../lib/serialize';
import { Activity } from '../models/Activity';
import { Comment } from '../models/Comment';
import { Project } from '../models/Project';
import { Task } from '../models/Task';
import { User, USER_PUBLIC_FIELDS } from '../models/User';
import { requireMembership } from './access.service';
import { recordActivity } from './activity.service';

const DEFAULT_LABELS = [
  { name: 'Bug', color: '#ef4444' },
  { name: 'Feature', color: '#6366f1' },
  { name: 'Improvement', color: '#10b981' },
];

async function openCounts(projectIds: Types.ObjectId[]): Promise<Map<string, number>> {
  const rows = await Task.aggregate<{ _id: Types.ObjectId; count: number }>([
    { $match: { project: { $in: projectIds }, status: { $ne: 'done' } } },
    { $group: { _id: '$project', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.count]));
}

async function loadDTO(projectId: Types.ObjectId | string, viewerId: string): Promise<ProjectDTO> {
  const project = await Project.findById(projectId)
    .populate('members.user', USER_PUBLIC_FIELDS)
    .lean<LeanProject>();
  if (!project) throw notFound('Project');
  const counts = await openCounts([new Types.ObjectId(String(project._id))]);
  return toProjectDTO(project, viewerId, counts.get(String(project._id)) ?? 0);
}

export async function listProjects(userId: string): Promise<ProjectDTO[]> {
  const projects = await Project.find({ 'members.user': userId })
    .sort({ createdAt: 1 })
    .populate('members.user', USER_PUBLIC_FIELDS)
    .lean<LeanProject[]>();
  const counts = await openCounts(projects.map((p) => new Types.ObjectId(String(p._id))));
  return projects.map((p) => toProjectDTO(p, userId, counts.get(String(p._id)) ?? 0));
}

export async function getProject(userId: string, projectId: string): Promise<ProjectDTO> {
  await requireMembership(projectId, userId);
  return loadDTO(projectId, userId);
}

export async function createProject(
  userId: string,
  input: CreateProjectInput & { key: string; description: string },
): Promise<ProjectDTO> {
  const clash = await Project.exists({ 'members.user': userId, key: input.key });
  if (clash) throw conflict(`You already have a project with the key ${input.key}`);

  const project = await Project.create({
    name: input.name,
    key: input.key,
    description: input.description,
    color: input.color ?? LABEL_COLORS[0],
    owner: userId,
    members: [{ user: userId, role: 'owner', joinedAt: new Date() }],
    labels: DEFAULT_LABELS,
  });
  await recordActivity({ project: project._id, actor: userId, type: 'project.created' });
  return loadDTO(project._id, userId);
}

export async function updateProject(
  userId: string,
  projectId: string,
  input: UpdateProjectInput,
): Promise<ProjectDTO> {
  const { project } = await requireMembership(projectId, userId, 'owner');
  project.set(input);
  await project.save();
  return loadDTO(project._id, userId);
}

export async function deleteProject(userId: string, projectId: string): Promise<void> {
  const { project } = await requireMembership(projectId, userId, 'owner');
  await Promise.all([
    Task.deleteMany({ project: project._id }),
    Comment.deleteMany({ project: project._id }),
    Activity.deleteMany({ project: project._id }),
  ]);
  await project.deleteOne();
}

/* -------------------------------------------------------------- members */

export async function addMember(
  userId: string,
  projectId: string,
  input: Required<AddMemberInput>,
): Promise<ProjectDTO> {
  const { project } = await requireMembership(projectId, userId, 'owner');
  const invitee = await User.findOne({ email: input.email });
  if (!invitee) {
    throw new AppError(
      404,
      'USER_NOT_FOUND',
      'No user with that email. Ask them to sign up first.',
    );
  }
  if (project.members.some((m) => String(m.user) === String(invitee._id))) {
    throw conflict('That user is already a member');
  }
  project.members.push({ user: invitee._id, role: input.role, joinedAt: new Date() });
  await project.save();
  await recordActivity({
    project: project._id,
    actor: userId,
    type: 'member.added',
    changes: [{ field: 'member', from: null, to: invitee.name }],
  });
  return loadDTO(project._id, userId);
}

const ownerCount = (members: { role: ProjectRole }[]) =>
  members.filter((m) => m.role === 'owner').length;

export async function updateMemberRole(
  userId: string,
  projectId: string,
  memberId: string,
  role: ProjectRole,
): Promise<ProjectDTO> {
  const { project } = await requireMembership(projectId, userId, 'owner');
  const member = project.members.find((m) => String(m.user) === memberId);
  if (!member) throw notFound('Member');
  if (member.role === 'owner' && role !== 'owner' && ownerCount(project.members) === 1) {
    throw badRequest('A project needs at least one owner');
  }
  member.role = role;
  await project.save();
  return loadDTO(project._id, userId);
}

/** Owners can remove anyone; members can only remove themselves (leave). */
export async function removeMember(
  userId: string,
  projectId: string,
  memberId: string,
): Promise<void> {
  const { project, role } = await requireMembership(projectId, userId);
  if (role !== 'owner' && memberId !== userId) throw forbidden('Only project owners can do this');
  const member = project.members.find((m) => String(m.user) === memberId);
  if (!member) throw notFound('Member');
  if (member.role === 'owner' && ownerCount(project.members) === 1) {
    throw badRequest('A project needs at least one owner');
  }
  project.members = project.members.filter((m) => String(m.user) !== memberId);
  await project.save();
  // Unassign their open tasks so nothing is silently owned by a non-member.
  await Task.updateMany({ project: project._id, assignee: memberId }, { assignee: null });
  const removed = await User.findById(memberId).select('name').lean<{ name: string }>();
  await recordActivity({
    project: project._id,
    actor: userId,
    type: 'member.removed',
    changes: [{ field: 'member', from: removed?.name ?? null, to: null }],
  });
}

/* --------------------------------------------------------------- labels */

export async function createLabel(
  userId: string,
  projectId: string,
  input: LabelInput,
): Promise<ProjectDTO> {
  const { project } = await requireMembership(projectId, userId, 'owner');
  if (project.labels.some((l) => l.name.toLowerCase() === input.name.toLowerCase())) {
    throw conflict('A label with that name already exists');
  }
  project.labels.push({ _id: new Types.ObjectId(), ...input });
  await project.save();
  return loadDTO(project._id, userId);
}

export async function deleteLabel(
  userId: string,
  projectId: string,
  labelId: string,
): Promise<ProjectDTO> {
  const { project } = await requireMembership(projectId, userId, 'owner');
  const before = project.labels.length;
  project.labels = project.labels.filter((l) => String(l._id) !== labelId);
  if (project.labels.length === before) throw notFound('Label');
  await project.save();
  await Task.updateMany({ project: project._id }, { $pull: { labels: labelId } });
  return loadDTO(project._id, userId);
}
