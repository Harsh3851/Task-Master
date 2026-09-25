import type { Activity as ActivityDTO, ActivityChange, ActivityType } from '@taskmaster/shared';
import type { Types } from 'mongoose';
import { toActivityDTO, type LeanActivity } from '../lib/serialize';
import { Activity } from '../models/Activity';
import { USER_PUBLIC_FIELDS } from '../models/User';

interface RecordInput {
  project: Types.ObjectId | string;
  actor: Types.ObjectId | string;
  type: ActivityType;
  task?: { _id: Types.ObjectId | string; key: string; title: string } | null;
  changes?: ActivityChange[];
  createdAt?: Date;
}

export async function recordActivity(input: RecordInput): Promise<void> {
  await Activity.create({
    project: input.project,
    actor: input.actor,
    type: input.type,
    task: input.task?._id ?? null,
    taskKey: input.task?.key ?? null,
    taskTitle: input.task?.title ?? null,
    changes: input.changes ?? [],
    createdAt: input.createdAt ?? new Date(),
  });
}

async function list(filter: Record<string, unknown>, limit: number): Promise<ActivityDTO[]> {
  const rows = await Activity.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .populate('actor', USER_PUBLIC_FIELDS)
    .lean<LeanActivity[]>();
  return rows.map(toActivityDTO);
}

export const listTaskActivity = (taskId: string) => list({ task: taskId }, 100);
export const listProjectActivity = (projectId: string, limit = 30) =>
  list({ project: projectId }, limit);
