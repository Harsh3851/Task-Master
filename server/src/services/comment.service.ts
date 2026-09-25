import type { Comment as CommentDTO, CommentInput } from '@taskmaster/shared';
import { isValidObjectId } from 'mongoose';
import { forbidden, notFound } from '../lib/errors';
import { toCommentDTO, type LeanComment } from '../lib/serialize';
import { Comment } from '../models/Comment';
import { Task } from '../models/Task';
import { USER_PUBLIC_FIELDS } from '../models/User';
import { requireMembership } from './access.service';
import { recordActivity } from './activity.service';
import { requireTaskAccess } from './task.service';

export async function listComments(userId: string, taskId: string): Promise<CommentDTO[]> {
  const { task } = await requireTaskAccess(userId, taskId);
  const rows = await Comment.find({ task: task._id })
    .sort({ createdAt: 1 })
    .populate('author', USER_PUBLIC_FIELDS)
    .lean<LeanComment[]>();
  return rows.map(toCommentDTO);
}

export async function addComment(
  userId: string,
  taskId: string,
  input: CommentInput,
): Promise<CommentDTO> {
  const { task, project } = await requireTaskAccess(userId, taskId);
  const comment = await Comment.create({
    task: task._id,
    project: project._id,
    author: userId,
    body: input.body,
  });
  await Task.updateOne({ _id: task._id }, { $inc: { commentCount: 1 } });
  await recordActivity({
    project: project._id,
    actor: userId,
    type: 'comment.added',
    task: { _id: task._id, key: `${project.key}-${task.number}`, title: task.title },
    changes: [{ field: 'comment', from: null, to: input.body.slice(0, 140) }],
  });
  const populated = await Comment.findById(comment._id)
    .populate('author', USER_PUBLIC_FIELDS)
    .lean<LeanComment>();
  return toCommentDTO(populated!);
}

/** Authors can delete their own comments; project owners can delete any. */
export async function deleteComment(userId: string, commentId: string): Promise<void> {
  if (!isValidObjectId(commentId)) throw notFound('Comment');
  const comment = await Comment.findById(commentId);
  if (!comment) throw notFound('Comment');
  const { role } = await requireMembership(String(comment.project), userId);
  if (role !== 'owner' && String(comment.author) !== userId) {
    throw forbidden('You can only delete your own comments');
  }
  await comment.deleteOne();
  await Task.updateOne({ _id: comment.task }, { $inc: { commentCount: -1 } });
}
