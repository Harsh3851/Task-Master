import type { NextFunction, Request, Response } from 'express';
import { unauthorized } from '../lib/errors';
import { verifyAccessToken } from '../lib/tokens';

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by `requireAuth`. */
    userId?: string;
  }
}

/** Requires a valid `Authorization: Bearer <access token>` header. */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(unauthorized());
  try {
    req.userId = verifyAccessToken(token).sub;
    next();
  } catch (err) {
    next(err);
  }
}

/** Returns the authenticated user id (only valid behind `requireAuth`). */
export function currentUserId(req: Request): string {
  if (!req.userId) throw unauthorized();
  return req.userId;
}
