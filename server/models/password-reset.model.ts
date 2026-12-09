import { and, count, eq, gt, gte, isNull } from 'drizzle-orm';
import { db, Executor } from '../db/client.js';
import { passwordResets } from '../db/schema.js';

/** Data access for the `password_resets` table. */
export const PasswordResetModel = {
  async create(
    input: { id: string; userId: string; tokenHash: string; expiresAt: Date },
    exec: Executor = db
  ): Promise<void> {
    await exec.insert(passwordResets).values(input);
  },

  /** How many reset links the user has asked for since `since` (rate limit). */
  async countSince(userId: string, since: Date, exec: Executor = db): Promise<number> {
    const [row] = await exec
      .select({ n: count() })
      .from(passwordResets)
      .where(and(eq(passwordResets.userId, userId), gte(passwordResets.createdAt, since)));
    return row?.n ?? 0;
  },

  /**
   * The unused, unexpired reset with this token hash. With `forUpdate`, the
   * row is locked so two requests can't both use the same link.
   */
  async findUsable(
    tokenHash: string,
    exec: Executor = db,
    options: { forUpdate?: boolean } = {}
  ): Promise<{ id: string; userId: string } | undefined> {
    const query = exec
      .select({ id: passwordResets.id, userId: passwordResets.userId })
      .from(passwordResets)
      .where(
        and(
          eq(passwordResets.tokenHash, tokenHash),
          isNull(passwordResets.usedAt),
          gt(passwordResets.expiresAt, new Date())
        )
      )
      .limit(1);
    const [row] = options.forUpdate ? await query.for('update') : await query;
    return row;
  },

  /** Marks every unused link of the user as used, so none of them works again. */
  async useAllForUser(userId: string, exec: Executor = db): Promise<void> {
    await exec
      .update(passwordResets)
      .set({ usedAt: new Date() })
      .where(and(eq(passwordResets.userId, userId), isNull(passwordResets.usedAt)));
  },
};
