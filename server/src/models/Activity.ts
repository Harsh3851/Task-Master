import type { ActivityChange, ActivityType } from '@taskmaster/shared';
import { Schema, model, type Types } from 'mongoose';

export interface ActivityAttrs {
  project: Types.ObjectId;
  task: Types.ObjectId | null;
  /** Denormalised so the log stays readable after a task is deleted. */
  taskKey: string | null;
  taskTitle: string | null;
  actor: Types.ObjectId;
  type: ActivityType;
  changes: ActivityChange[];
  createdAt: Date;
}

const activitySchema = new Schema<ActivityAttrs>(
  {
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    task: { type: Schema.Types.ObjectId, ref: 'Task', default: null },
    taskKey: { type: String, default: null },
    taskTitle: { type: String, default: null },
    actor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, required: true },
    changes: {
      type: [{ field: String, from: String, to: String, _id: false }],
      default: [],
    },
    createdAt: { type: Date, default: () => new Date() },
  },
  { versionKey: false },
);

activitySchema.index({ project: 1, createdAt: -1 });
activitySchema.index({ task: 1, createdAt: -1 });

export const Activity = model<ActivityAttrs>('Activity', activitySchema);
