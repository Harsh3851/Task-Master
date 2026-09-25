import 'dotenv/config';
import { z } from 'zod';

const bool = z.enum(['true', 'false', '1', '0']).transform((v) => v === 'true' || v === '1');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    MONGODB_URI: z.string().trim().optional().default(''),
    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    REFRESH_TOKEN_SECRET: z.string().min(32, 'REFRESH_TOKEN_SECRET must be at least 32 characters'),
    ACCESS_TOKEN_TTL: z.string().default('15m'),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    CORS_ORIGIN: z
      .string()
      .default('http://localhost:5173')
      .transform((v) =>
        v
          .split(',')
          .map((o) => o.trim().replace(/\/$/, ''))
          .filter(Boolean),
      ),
    COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    COOKIE_SECURE: bool.default('false'),
    SEED_DEMO_ON_START: bool.default('true'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
  })
  .superRefine((cfg, ctx) => {
    if (cfg.NODE_ENV === 'production' && !cfg.MONGODB_URI) {
      ctx.addIssue({ code: 'custom', path: ['MONGODB_URI'], message: 'Required in production' });
    }
    if (cfg.COOKIE_SAMESITE === 'none' && !cfg.COOKIE_SECURE) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'Must be true when COOKIE_SAMESITE=none',
      });
    }
  });

const isTest = process.env.NODE_ENV === 'test' || process.env.VITEST === 'true';

const defaultsForLocal =
  isTest || process.env.NODE_ENV !== 'production'
    ? {
        JWT_ACCESS_SECRET: 'dev-only-access-secret-change-me-0123456789',
        REFRESH_TOKEN_SECRET: 'dev-only-refresh-secret-change-me-0123456789',
      }
    : {};

const parsed = schema.safeParse({
  ...defaultsForLocal,
  ...Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== '')),
  ...(isTest ? { NODE_ENV: 'test', LOG_LEVEL: process.env.LOG_LEVEL ?? 'silent' } : {}),
});

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  console.error(`Invalid environment configuration:\n${issues.join('\n')}`);
  process.exit(1);
}

export const config = parsed.data;
export type Config = typeof config;
