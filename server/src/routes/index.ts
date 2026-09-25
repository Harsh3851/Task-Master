import {
  addMemberSchema,
  commentSchema,
  createProjectSchema,
  createTaskSchema,
  labelSchema,
  loginSchema,
  moveTaskSchema,
  registerSchema,
  taskQuerySchema,
  updateMemberSchema,
  updateProjectSchema,
  updateTaskSchema,
} from '@taskmaster/shared';
import { Router } from 'express';
import mongoose from 'mongoose';
import * as authCtrl from '../controllers/auth.controller';
import * as projectCtrl from '../controllers/project.controller';
import * as taskCtrl from '../controllers/task.controller';
import { asyncHandler as h } from '../lib/asyncHandler';
import { requireAuth } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';

export function buildRouter(): Router {
  const api = Router();

  api.get('/health', (_req, res) => {
    res.json({ status: 'ok', db: mongoose.connection.readyState === 1 ? 'up' : 'down' });
  });

  /* auth */
  const auth = Router();
  auth.use(authLimiter);
  auth.post('/register', validate({ body: registerSchema }), h(authCtrl.register));
  auth.post('/login', validate({ body: loginSchema }), h(authCtrl.login));
  auth.post('/demo', h(authCtrl.demo));
  auth.post('/refresh', h(authCtrl.refresh));
  auth.post('/logout', h(authCtrl.logout));
  auth.get('/me', requireAuth, h(authCtrl.me));
  api.use('/auth', auth);

  /* everything below requires a valid access token */
  api.use(requireAuth);

  const projects = Router();
  projects.get('/', h(projectCtrl.list));
  projects.post('/', validate({ body: createProjectSchema }), h(projectCtrl.create));
  projects.get('/:projectId', h(projectCtrl.get));
  projects.patch('/:projectId', validate({ body: updateProjectSchema }), h(projectCtrl.update));
  projects.delete('/:projectId', h(projectCtrl.remove));
  projects.post(
    '/:projectId/members',
    validate({ body: addMemberSchema }),
    h(projectCtrl.addMember),
  );
  projects.patch(
    '/:projectId/members/:userId',
    validate({ body: updateMemberSchema }),
    h(projectCtrl.updateMember),
  );
  projects.delete('/:projectId/members/:userId', h(projectCtrl.removeMember));
  projects.post('/:projectId/labels', validate({ body: labelSchema }), h(projectCtrl.createLabel));
  projects.delete('/:projectId/labels/:labelId', h(projectCtrl.deleteLabel));
  projects.get('/:projectId/activity', h(projectCtrl.activity));
  projects.get('/:projectId/dashboard', h(projectCtrl.dashboard));
  projects.get('/:projectId/tasks', validate({ query: taskQuerySchema }), h(taskCtrl.list));
  projects.post('/:projectId/tasks', validate({ body: createTaskSchema }), h(taskCtrl.create));
  api.use('/projects', projects);

  const tasks = Router();
  tasks.get('/:taskId', h(taskCtrl.get));
  tasks.patch('/:taskId', validate({ body: updateTaskSchema }), h(taskCtrl.update));
  tasks.delete('/:taskId', h(taskCtrl.remove));
  tasks.patch('/:taskId/move', validate({ body: moveTaskSchema }), h(taskCtrl.move));
  tasks.get('/:taskId/activity', h(taskCtrl.activity));
  tasks.get('/:taskId/comments', h(taskCtrl.listComments));
  tasks.post('/:taskId/comments', validate({ body: commentSchema }), h(taskCtrl.addComment));
  api.use('/tasks', tasks);

  api.delete('/comments/:commentId', h(taskCtrl.deleteComment));
  api.get('/me/tasks', validate({ query: taskQuerySchema }), h(taskCtrl.mine));

  return api;
}
