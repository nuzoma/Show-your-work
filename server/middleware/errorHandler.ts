import type { ErrorRequestHandler } from 'express';
import { HttpError } from '../utils/HttpError.js';

/**
 * Turns an HttpError into `{ error: message }` with its status code, and does
 * the same for request bodies the JSON parser refused (too large, bad JSON).
 * Any other error goes on to Express's default error handler.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err?.type === 'entity.too.large') {
    res.status(413).json({ error: 'Request is too large. Upload images instead of sending them inline.' });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Request body is not valid JSON.' });
    return;
  }
  next(err);
};
