import { createHmac, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import { unauthorized } from './errors';

interface AccessPayload {
  sub: string;
}

export function signAccessToken(userId: string): string {
  return jwt.sign({ sub: userId } satisfies AccessPayload, config.JWT_ACCESS_SECRET, {
    expiresIn: config.ACCESS_TOKEN_TTL as jwt.SignOptions['expiresIn'],
    issuer: 'task-master',
  });
}

export function verifyAccessToken(token: string): AccessPayload {
  try {
    const payload = jwt.verify(token, config.JWT_ACCESS_SECRET, { issuer: 'task-master' });
    if (typeof payload === 'string' || typeof payload.sub !== 'string') throw new Error('bad');
    return { sub: payload.sub };
  } catch {
    throw unauthorized('Access token is invalid or expired');
  }
}

/** Opaque, high-entropy refresh token (sent to the browser only as an httpOnly cookie). */
export function generateRefreshToken(): string {
  return randomBytes(48).toString('base64url');
}

/** Refresh tokens are stored as keyed hashes so a database leak cannot be replayed. */
export function hashRefreshToken(token: string): string {
  return createHmac('sha256', config.REFRESH_TOKEN_SECRET).update(token).digest('hex');
}

export const REFRESH_COOKIE = 'tm_refresh';
