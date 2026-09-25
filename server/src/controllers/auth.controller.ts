import type { AuthResponse } from '@taskmaster/shared';
import type { CookieOptions, Request, Response } from 'express';
import { config } from '../config/env';
import { REFRESH_COOKIE } from '../lib/tokens';
import { currentUserId } from '../middleware/auth';
import * as auth from '../services/auth.service';

const cookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: config.COOKIE_SECURE,
  sameSite: config.COOKIE_SAMESITE,
  path: '/api/auth',
});

function sendSession(res: Response, session: auth.Session, status = 200) {
  res.cookie(REFRESH_COOKIE, session.refreshToken, {
    ...cookieOptions(),
    expires: session.refreshExpiresAt,
  });
  const body: AuthResponse = { user: session.user, accessToken: session.accessToken };
  res.status(status).json(body);
}

const refreshCookie = (req: Request): string | undefined => req.cookies?.[REFRESH_COOKIE];

export async function register(req: Request, res: Response) {
  sendSession(res, await auth.register(req.body), 201);
}

export async function login(req: Request, res: Response) {
  sendSession(res, await auth.login(req.body));
}

export async function demo(_req: Request, res: Response) {
  sendSession(res, await auth.demoLogin());
}

export async function refresh(req: Request, res: Response) {
  // No cookie at all simply means "not signed in" - not an error worth a 401.
  if (!refreshCookie(req)) {
    res.status(204).end();
    return;
  }
  try {
    sendSession(res, await auth.refresh(refreshCookie(req)));
  } catch (err) {
    res.clearCookie(REFRESH_COOKIE, cookieOptions());
    throw err;
  }
}

export async function logout(req: Request, res: Response) {
  await auth.logout(refreshCookie(req));
  res.clearCookie(REFRESH_COOKIE, cookieOptions());
  res.status(204).end();
}

export async function me(req: Request, res: Response) {
  res.json({ user: await auth.getMe(currentUserId(req)) });
}
