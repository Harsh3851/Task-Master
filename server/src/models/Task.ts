import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus,
} from '@taskmaster/shared';
import { Schema, model, type HydratedDocument, type Types } from 'mongoose';

export interface ChecklistItemAttrs {
  _id: Types.ObjectId;
  text: string;
  done: boolean;
}

export interface TaskAttrs {
  project: Types.ObjectId;
  number: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: Types.ObjectId | null;
  reporter: Types.ObjectId;
  labels: Types.ObjectId[];
  dueDate: Date | null;
  estimate: number | null;
  checklist: Types.DocumentArray<ChecklistItemAttrs>;
  order: number;
  completedAt: Date | null;
  commentCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const checklistItemSchema = new Schema<ChecklistItemAttrs>({
  text: { type: String, required: true, trim: true, maxlength: 200 },
  done: { type: Boolean, default: false },
});

const taskSchema = new Schema<TaskAttrs>(
  {
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    number: { type: Number, required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '' },
    status: { type: String, enum: TASK_STATUSES, default: 'todo' },
    priority: { type: String, enum: TASK_PRIORITIES, default: 'medium' },
    assignee: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    labels: [{ type: Schema.Types.ObjectId }],
    dueDate: { type: Date, default: null },
    estimate: { type: Number, default: null },
    checklist: { type: [checklistItemSchema], default: [] },
    order: { type: Number, required: true },
    completedAt: { type: Date, default: null },
    commentCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

taskSchema.index({ project: 1, number: 1 }, { unique: true });
taskSchema.index({ project: 1, status: 1, order: 1 });
taskSchema.index({ assignee: 1, status: 1 });
taskSchema.index({ title: 'text', description: 'text' }, { weights: { title: 5, description: 1 } });

export const Task = model<TaskAttrs>('Task', taskSchema);
export type TaskDoc = HydratedDocument<TaskAttrs>;
