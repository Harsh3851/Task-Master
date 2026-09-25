import { PROJECT_ROLES, type ProjectRole } from '@taskmaster/shared';
import { Schema, model, type HydratedDocument, type Types } from 'mongoose';

export interface MemberAttrs {
  user: Types.ObjectId;
  role: ProjectRole;
  joinedAt: Date;
}

export interface LabelAttrs {
  _id: Types.ObjectId;
  name: string;
  color: string;
}

export interface ProjectAttrs {
  name: string;
  key: string;
  description: string;
  color: string;
  owner: Types.ObjectId;
  members: MemberAttrs[];
  labels: LabelAttrs[];
  /** Monotonic counter used to number tasks (ATL-1, ATL-2, ...). */
  taskSeq: number;
  createdAt: Date;
  updatedAt: Date;
}

const memberSchema = new Schema<MemberAttrs>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: PROJECT_ROLES, required: true, default: 'member' },
    joinedAt: { type: Date, default: () => new Date() },
  },
  { _id: false },
);

const labelSchema = new Schema<LabelAttrs>({
  name: { type: String, required: true, trim: true, maxlength: 30 },
  color: { type: String, required: true },
});

const projectSchema = new Schema<ProjectAttrs>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    key: { type: String, required: true, uppercase: true, trim: true },
    description: { type: String, default: '' },
    color: { type: String, default: '#6366f1' },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    members: { type: [memberSchema], default: [] },
    labels: { type: [labelSchema], default: [] },
    taskSeq: { type: Number, default: 0 },
  },
  { timestamps: true },
);

projectSchema.index({ 'members.user': 1 });

export const Project = model<ProjectAttrs>('Project', projectSchema);
export type ProjectDoc = HydratedDocument<ProjectAttrs>;
