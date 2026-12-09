import { and, eq, gt, lte } from 'drizzle-orm';
import type { User } from '../../src/types.js';
import { db, Executor } from '../db/client.js';
import { toUser } from '../db/mappers.js';
import { sessions, users } from '../db/schema.js';

/** Data access for the `sessions` table. */
export const SessionModel = {
  async create(
    input: { id: string; userId: string; tokenHash: string; expiresAt: Date },
    exec: Executor = db
  ): Promise<void> {
    await exec.insert(sessions).values(input);
  },

  /** The unexpired session with this token hash, and its user. */
  async findValidByTokenHash(
    tokenHash: string,
    exec: Executor = db
  ): Promise<{ sessionId: string; user: User } | undefined> {
    const [row] = await exec
      .select({ sessionId: sessions.id, user: users })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
      .limit(1);
    return row ? { sessionId: row.sessionId, user: toUser(row.user) } : undefined;
  },

  async deleteById(id: string, exec: Executor = db): Promise<void> {
    await exec.delete(sessions).where(eq(sessions.id, id));
  },

  /** Ends every session of a user (after a password reset). */
  async deleteAllForUser(userId: string, exec: Executor = db): Promise<void> {
    await exec.delete(sessions).where(eq(sessions.userId, userId));
  },

  /** Removes a user's expired sessions (housekeeping on login). */
  async deleteExpiredForUser(userId: string, exec: Executor = db): Promise<void> {
    await exec
      .delete(sessions)
      .where(and(eq(sessions.userId, userId), lte(sessions.expiresAt, new Date())));
  },
};
