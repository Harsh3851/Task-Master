import { randomUUID } from 'node:crypto';
import {
  AVATAR_COLORS,
  DEMO_USER_EMAIL,
  type AuthUser,
  type LoginInput,
  type RegisterInput,
} from '@taskmaster/shared';
import bcrypt from 'bcryptjs';
import { config } from '../config/env';
import { conflict, notFound, unauthorized } from '../lib/errors';
import { logger } from '../lib/logger';
import { toAuthUser } from '../lib/serialize';
import { generateRefreshToken, hashRefreshToken, signAccessToken } from '../lib/tokens';
import { RefreshToken } from '../models/RefreshToken';
import { User, type UserDoc } from '../models/User';
import { ensureDemoWorkspace } from './seed.service';

const BCRYPT_ROUNDS = config.NODE_ENV === 'test' ? 4 : 12;
/** Compared against when the email is unknown, so both paths cost one bcrypt check. */
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

export interface Session {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_ROUNDS);

function pickAvatarColor(seed: string): string {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

async function issueSession(user: UserDoc, family: string = randomUUID()): Promise<Session> {
  const refreshToken = generateRefreshToken();
  const refreshExpiresAt = new Date(Date.now() + config.REFRESH_TOKEN_TTL_DAYS * 86_400_000);
  await RefreshToken.create({
    user: user._id,
    tokenHash: hashRefreshToken(refreshToken),
    family,
    expiresAt: refreshExpiresAt,
  });
  return {
    user: toAuthUser(user),
    accessToken: signAccessToken(String(user._id)),
    refreshToken,
    refreshExpiresAt,
  };
}

export async function register(input: RegisterInput): Promise<Session> {
  if (await User.exists({ email: input.email })) {
    throw conflict('An account with this email already exists');
  }
  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash: await hashPassword(input.password),
    avatarColor: pickAvatarColor(input.email),
  });
  return issueSession(user);
}

export async function login(input: LoginInput): Promise<Session> {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  const ok = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw unauthorized('Invalid email or password');
  return issueSession(user);
}

/** One-click login into the seeded demo workspace (created on first use). */
export async function demoLogin(): Promise<Session> {
  let user = await User.findOne({ email: DEMO_USER_EMAIL });
  if (!user) {
    await ensureDemoWorkspace();
    user = await User.findOne({ email: DEMO_USER_EMAIL });
  }
  if (!user) throw notFound('Demo account');
  return issueSession(user);
}

/**
 * Rotates a refresh token. Presenting a token that was already rotated is a
 * strong signal of theft, so the whole token family is revoked.
 */
export async function refresh(token: string | undefined): Promise<Session> {
  if (!token) throw unauthorized('No refresh token');
  const record = await RefreshToken.findOne({ tokenHash: hashRefreshToken(token) });
  if (!record) throw unauthorized('Refresh token is invalid');

  if (record.revokedAt) {
    await RefreshToken.updateMany(
      { family: record.family, revokedAt: null },
      { revokedAt: new Date() },
    );
    logger.warn({ userId: String(record.user) }, 'Refresh token reuse detected; family revoked');
    throw unauthorized('Refresh token has been revoked');
  }
  if (record.expiresAt.getTime() <= Date.now()) throw unauthorized('Refresh token has expired');

  const user = await User.findById(record.user);
  if (!user) throw unauthorized('Account no longer exists');

  record.revokedAt = new Date();
  await record.save();
  return issueSession(user, record.family);
}

export async function logout(token: string | undefined): Promise<void> {
  if (!token) return;
  const record = await RefreshToken.findOne({ tokenHash: hashRefreshToken(token) });
  if (record) {
    await RefreshToken.updateMany(
      { family: record.family, revokedAt: null },
      { revokedAt: new Date() },
    );
  }
}

export async function getMe(userId: string): Promise<AuthUser> {
  const user = await User.findById(userId);
  if (!user) throw unauthorized('Account no longer exists');
  return toAuthUser(user);
}
