import { taskQuerySchema } from '@taskmaster/shared';
import type { Request, Response } from 'express';
import { currentUserId } from '../middleware/auth';
import { getQuery } from '../middleware/validate';
import { listTaskActivity } from '../services/activity.service';
import * as comments from '../services/comment.service';
import * as tasks from '../services/task.service';

const tid = (req: Request) => req.params.taskId;

export async function list(req: Request, res: Response) {
  const query = getQuery(req, taskQuerySchema);
  res.json({ tasks: await tasks.listTasks(currentUserId(req), req.params.projectId, query) });
}

export async function mine(req: Request, res: Response) {
  const query = getQuery(req, taskQuerySchema);
  res.json({ tasks: await tasks.listMyTasks(currentUserId(req), query) });
}

export async function create(req: Request, res: Response) {
  const task = await tasks.createTask(currentUserId(req), req.params.projectId, req.body);
  res.status(201).json({ task });
}

export async function get(req: Request, res: Response) {
  res.json({ task: await tasks.getTask(currentUserId(req), tid(req)) });
}

export async function update(req: Request, res: Response) {
  res.json({ task: await tasks.updateTask(currentUserId(req), tid(req), req.body) });
}

export async function move(req: Request, res: Response) {
  res.json({ task: await tasks.moveTask(currentUserId(req), tid(req), req.body) });
}

export async function remove(req: Request, res: Response) {
  await tasks.deleteTask(currentUserId(req), tid(req));
  res.status(204).end();
}

export async function activity(req: Request, res: Response) {
  await tasks.requireTaskAccess(currentUserId(req), tid(req));
  res.json({ activity: await listTaskActivity(tid(req)) });
}

export async function listComments(req: Request, res: Response) {
  res.json({ comments: await comments.listComments(currentUserId(req), tid(req)) });
}

export async function addComment(req: Request, res: Response) {
  const comment = await comments.addComment(currentUserId(req), tid(req), req.body);
  res.status(201).json({ comment });
}

export async function deleteComment(req: Request, res: Response) {
  await comments.deleteComment(currentUserId(req), req.params.commentId);
  res.status(204).end();
}
