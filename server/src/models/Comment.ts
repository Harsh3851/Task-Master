import { Schema, model, type HydratedDocument, type Types } from 'mongoose';

export interface CommentAttrs {
  task: Types.ObjectId;
  project: Types.ObjectId;
  author: Types.ObjectId;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

const commentSchema = new Schema<CommentAttrs>(
  {
    task: { type: Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, maxlength: 5000 },
  },
  { timestamps: true },
);

export const Comment = model<CommentAttrs>('Comment', commentSchema);
export type CommentDoc = HydratedDocument<CommentAttrs>;
