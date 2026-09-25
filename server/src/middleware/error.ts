import type { ApiErrorBody } from '@taskmaster/shared';
import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors';
import { logger } from '../lib/logger';

function send(res: Response, status: number, body: ApiErrorBody) {
  res.status(status).json(body);
}

export function notFoundHandler(req: Request, res: Response) {
  send(res, 404, {
    error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` },
  });
}

/** Central error handler: every error leaves the API in the same JSON shape. */
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return send(res, err.status, {
      error: { code: err.code, message: err.message, details: err.details },
    });
  }

  if (err instanceof ZodError) {
    return send(res, 400, {
      error: {
        code: 'VALIDATION_ERROR',
        message: err.issues[0]?.message ?? 'Invalid request',
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    });
  }

  if (err instanceof mongoose.Error.CastError) {
    return send(res, 400, { error: { code: 'INVALID_ID', message: `Invalid ${err.path}` } });
  }

  if (typeof err === 'object' && err && 'code' in err && err.code === 11000) {
    return send(res, 409, { error: { code: 'CONFLICT', message: 'Resource already exists' } });
  }

  // Malformed JSON body from express.json()
  if (err instanceof SyntaxError && 'status' in err && err.status === 400) {
    return send(res, 400, { error: { code: 'INVALID_JSON', message: 'Malformed JSON body' } });
  }

  logger.error({ err, path: req.path, method: req.method }, 'Unhandled error');
  return send(res, 500, {
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
  });
}
