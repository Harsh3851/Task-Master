import type { Request, Response } from 'express';
import { currentUserId } from '../middleware/auth';
import { listProjectActivity } from '../services/activity.service';
import { requireMembership } from '../services/access.service';
import { getDashboard } from '../services/dashboard.service';
import * as projects from '../services/project.service';

const pid = (req: Request) => req.params.projectId;

export async function list(req: Request, res: Response) {
  res.json({ projects: await projects.listProjects(currentUserId(req)) });
}

export async function create(req: Request, res: Response) {
  res.status(201).json({ project: await projects.createProject(currentUserId(req), req.body) });
}

export async function get(req: Request, res: Response) {
  res.json({ project: await projects.getProject(currentUserId(req), pid(req)) });
}

export async function update(req: Request, res: Response) {
  res.json({ project: await projects.updateProject(currentUserId(req), pid(req), req.body) });
}

export async function remove(req: Request, res: Response) {
  await projects.deleteProject(currentUserId(req), pid(req));
  res.status(204).end();
}

export async function addMember(req: Request, res: Response) {
  res
    .status(201)
    .json({ project: await projects.addMember(currentUserId(req), pid(req), req.body) });
}

export async function updateMember(req: Request, res: Response) {
  const project = await projects.updateMemberRole(
    currentUserId(req),
    pid(req),
    req.params.userId,
    req.body.role,
  );
  res.json({ project });
}

export async function removeMember(req: Request, res: Response) {
  await projects.removeMember(currentUserId(req), pid(req), req.params.userId);
  res.status(204).end();
}

export async function createLabel(req: Request, res: Response) {
  res
    .status(201)
    .json({ project: await projects.createLabel(currentUserId(req), pid(req), req.body) });
}

export async function deleteLabel(req: Request, res: Response) {
  res.json({
    project: await projects.deleteLabel(currentUserId(req), pid(req), req.params.labelId),
  });
}

export async function activity(req: Request, res: Response) {
  await requireMembership(pid(req), currentUserId(req));
  res.json({ activity: await listProjectActivity(pid(req), 50) });
}

export async function dashboard(req: Request, res: Response) {
  res.json({ dashboard: await getDashboard(currentUserId(req), pid(req)) });
}
