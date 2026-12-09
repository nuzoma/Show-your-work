import type { Request, RequestHandler } from 'express';
import { ALLOW_LEGACY_ACTOR_ID } from '../config/env.js';
import { getSessionByToken } from '../services/auth.service.js';
import { HttpError } from '../utils/HttpError.js';
import { readBearerToken } from '../utils/tokens.js';
import { asyncHandler } from './asyncHandler.js';

const SIGN_IN_REQUIRED = 'Please sign in.';
const SESSION_EXPIRED = 'Your session has expired. Please sign in again.';

/**
 * Reads `Authorization: Bearer <token>`. A valid token sets req.user and
 * req.sessionId; an unknown or expired one sets req.hasInvalidToken.
 * Never rejects on its own.
 */
export const optionalAuth: RequestHandler = asyncHandler(async (req, _res, next) => {
  const token = readBearerToken(req.headers.authorization);
  if (token) {
    const session = await getSessionByToken(token);
    if (session) {
      req.user = session.user;
      req.sessionId = session.sessionId;
    } else {
      req.hasInvalidToken = true;
    }
  }
  next();
});

/** Rejects with 401 unless the request has a valid token. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  if (req.user) return next();
  next(new HttpError(401, req.hasInvalidToken ? SESSION_EXPIRED : SIGN_IN_REQUIRED));
};

/**
 * For write endpoints. Allows a valid token, or, only while
 * ALLOW_LEGACY_ACTOR_ID=true, a request with no token that names its actor
 * in the body. A token that was sent but is invalid is always rejected.
 */
export const requireActor: RequestHandler = (req, _res, next) => {
  if (req.user) return next();
  if (req.hasInvalidToken) return next(new HttpError(401, SESSION_EXPIRED));
  if (ALLOW_LEGACY_ACTOR_ID) return next();
  next(new HttpError(401, SIGN_IN_REQUIRED));
};

/**
 * The acting user's id: the signed-in user when there is a token (body ids are
 * ignored), otherwise the id the legacy client sent in the body.
 * Use only after requireActor.
 */
export function actorIdFrom(req: Request, legacyBodyId: unknown): string | undefined {
  if (req.user) return req.user.id;
  return typeof legacyBodyId === 'string' ? legacyBodyId : undefined;
}

/** True for a request allowed in by the legacy flag (no token at all). */
export function isLegacyRequest(req: Request): boolean {
  return !req.user && !req.hasInvalidToken && ALLOW_LEGACY_ACTOR_ID;
}
