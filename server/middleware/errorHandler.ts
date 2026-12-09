import type { ErrorRequestHandler } from 'express';
import { HttpError } from '../utils/HttpError.js';

/**
 * Turns an HttpError into `{ error: message }` with its status code.
 * Any other error goes on to Express's default error handler.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  next(err);
};
