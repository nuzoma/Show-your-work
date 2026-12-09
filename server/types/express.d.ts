import type { User } from '../../src/types.js';

declare global {
  namespace Express {
    interface Request {
      /** The signed-in user, set by optionalAuth when the bearer token is valid. */
      user?: User;
      /** The id of the session the token belongs to. */
      sessionId?: string;
      /** True when an Authorization header was sent but its token is unknown or expired. */
      hasInvalidToken?: boolean;
    }
  }
}

export {};
