import type { ApiErrorBody } from '@taskmaster/shared';
import rateLimit from 'express-rate-limit';
import { config } from '../config/env';

/** Brute-force protection for the auth endpoints (per IP). */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.NODE_ENV === 'test' ? 1000 : 50,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    const body: ApiErrorBody = {
      error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again later.' },
    };
    res.status(429).json(body);
  },
});
