import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny, z } from 'zod';

declare module 'express-serve-static-core' {
  interface Request {
    /** Parsed query string, set by `validate({ query })`. */
    validatedQuery?: unknown;
  }
}

interface Schemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
}

/**
 * Validates and normalises the request body / query with zod. Failures reach
 * the error handler as a ZodError and become a 400 VALIDATION_ERROR response.
 */
export const validate =
  ({ body, query }: Schemas) =>
  (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (body) req.body = body.parse(req.body ?? {});
      if (query) req.validatedQuery = query.parse(req.query);
      next();
    } catch (err) {
      next(err);
    }
  };

export function getQuery<T extends ZodTypeAny>(req: Request, _schema: T): z.infer<T> {
  return req.validatedQuery as z.infer<T>;
}
