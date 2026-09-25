import { computeDashboard, type Dashboard } from '@taskmaster/shared';
import { toTaskDTO, toUserSummary, type LeanTask } from '../lib/serialize';
import { Task } from '../models/Task';
import { User, USER_PUBLIC_FIELDS, type PopulatedUser } from '../models/User';
import { requireMembership } from './access.service';
import { listProjectActivity } from './activity.service';

/**
 * Project dashboard. Status, due and workload numbers use the same pure
 * function as the in-browser demo mode, so both modes always agree.
 */
export async function getDashboard(userId: string, projectId: string): Promise<Dashboard> {
  const { project } = await requireMembership(projectId, userId);
  const [tasks, members, recentActivity] = await Promise.all([
    Task.find({ project: project._id })
      .select('-description -checklist')
      .populate('assignee', USER_PUBLIC_FIELDS)
      .lean<LeanTask[]>(),
    User.find({ _id: { $in: project.members.map((m) => m.user) } })
      .select(USER_PUBLIC_FIELDS)
      .lean<PopulatedUser[]>(),
    listProjectActivity(projectId, 12),
  ]);
  const dtos = tasks.map((t) => toTaskDTO(t, project.key));
  return {
    ...computeDashboard(dtos, members.map(toUserSummary)),
    recentActivity,
  };
}
