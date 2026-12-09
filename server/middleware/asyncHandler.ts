import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Wraps a route handler so errors thrown in it (sync or async) are passed
 * to Express's error middleware instead of being lost.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => unknown
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve()
      .then(() => fn(req, res, next))
      .catch(next);
  };
}
