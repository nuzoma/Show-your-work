import { createHash, randomBytes } from 'crypto';

/** SHA-256 of a session token, as stored in sessions.token_hash. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * A new session token (32 random bytes, base64url). The token is sent to the
 * client once; only its hash is stored.
 */
export function createSessionToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: hashToken(token) };
}

/** A one-time password reset token: same format as a session token, only its hash is stored. */
export function createResetToken(): { token: string; tokenHash: string } {
  return createSessionToken();
}

/** Reads the token from an `Authorization: Bearer <token>` header. */
export function readBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header);
  return match ? match[1] : null;
}
