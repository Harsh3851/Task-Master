import type { ProjectRole } from '@taskmaster/shared';
import { isValidObjectId } from 'mongoose';
import { forbidden, notFound } from '../lib/errors';
import { Project, type ProjectDoc } from '../models/Project';

export interface Membership {
  project: ProjectDoc;
  role: ProjectRole;
}

/**
 * Loads a project and asserts that `userId` is a member. When `required` is
 * `owner`, only project owners pass. This is the single RBAC choke point used
 * by every project, task and comment service.
 */
export async function requireMembership(
  projectId: string,
  userId: string,
  required?: ProjectRole,
): Promise<Membership> {
  if (!isValidObjectId(projectId)) throw notFound('Project');
  const project = await Project.findById(projectId);
  if (!project) throw notFound('Project');

  const member = project.members.find((m) => String(m.user) === userId);
  if (!member) throw forbidden('You are not a member of this project');
  if (required === 'owner' && member.role !== 'owner') {
    throw forbidden('Only project owners can do this');
  }
  return { project, role: member.role };
}
