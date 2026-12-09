import { asc, eq, inArray, sql } from 'drizzle-orm';
import type { User } from '../../src/types.js';
import { db, Executor } from '../db/client.js';
import { toUser, userToRow } from '../db/mappers.js';
import { feedback, users } from '../db/schema.js';

export type { User } from '../../src/types.js';

/** Fields of a user that can change after sign-up. */
export type UserChanges = Partial<Omit<User, 'id' | 'joinedAt'>>;

/** Data access for the `users` table. Lists are oldest first (join order). */
export const UserModel = {
  async all(exec: Executor = db): Promise<User[]> {
    const rows = await exec.select().from(users).orderBy(asc(users.joinedAt), asc(users.id));
    return rows.map(toUser);
  },

  /** With `forUpdate`, locks the row until the transaction ends. */
  async findById(
    id: string | undefined,
    exec: Executor = db,
    options: { forUpdate?: boolean } = {}
  ): Promise<User | undefined> {
    if (!id) return undefined;
    const query = exec.select().from(users).where(eq(users.id, id)).limit(1);
    const [row] = options.forUpdate ? await query.for('update') : await query;
    return row ? toUser(row) : undefined;
  },

  /** Case-insensitive lookup by display name. */
  async findByName(name: string, exec: Executor = db): Promise<User | undefined> {
    const [row] = await exec
      .select()
      .from(users)
      .where(sql`lower(${users.name}) = lower(${name})`)
      .orderBy(asc(users.joinedAt), asc(users.id))
      .limit(1);
    return row ? toUser(row) : undefined;
  },

  async exists(id: string | undefined, exec: Executor = db): Promise<boolean> {
    if (!id) return false;
    const [row] = await exec
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return Boolean(row);
  },

  async idSet(exec: Executor = db): Promise<Set<string>> {
    const rows = await exec.select({ id: users.id }).from(users);
    return new Set(rows.map((r) => r.id));
  },

  async count(exec: Executor = db): Promise<number> {
    const [row] = await exec.select({ n: sql<number>`count(*)::int` }).from(users);
    return row?.n ?? 0;
  },

  /** Inserts a user; `passwordHash` is null for users who can't log in. */
  async insert(
    user: User,
    exec: Executor = db,
    passwordHash: string | null = null
  ): Promise<User> {
    const [row] = await exec
      .insert(users)
      .values({ ...userToRow(user), passwordHash })
      .returning();
    return toUser(row);
  },

  async emailExists(email: string, exec: Executor = db): Promise<boolean> {
    const [row] = await exec
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    return Boolean(row);
  },

  /** The user with this (lower-cased) email and their password hash, for login. */
  async findCredentialsByEmail(
    email: string,
    exec: Executor = db
  ): Promise<{ user: User; passwordHash: string | null } | undefined> {
    const [row] = await exec.select().from(users).where(eq(users.email, email)).limit(1);
    return row ? { user: toUser(row), passwordHash: row.passwordHash } : undefined;
  },

  /**
   * The author of a feedback item, with their row locked until the
   * transaction ends (so two marks can't award the same achievement twice).
   */
  async lockReviewerOfFeedback(feedbackId: string, exec: Executor): Promise<User | undefined> {
    const [row] = await exec
      .select()
      .from(users)
      .where(
        inArray(
          users.id,
          exec.select({ id: feedback.reviewerId }).from(feedback).where(eq(feedback.id, feedbackId))
        )
      )
      .limit(1)
      .for('update');
    return row ? toUser(row) : undefined;
  },

  /** Replaces the user's password hash (password reset). */
  async setPasswordHash(id: string, passwordHash: string, exec: Executor = db): Promise<void> {
    await exec.update(users).set({ passwordHash }).where(eq(users.id, id));
  },

  /**
   * Applies the given changes and returns the updated user.
   * A key present with value undefined clears a nullable column (email).
   */
  async update(id: string, changes: UserChanges, exec: Executor = db): Promise<User> {
    const set: Partial<typeof users.$inferInsert> = {};
    if ('name' in changes) set.name = changes.name;
    if ('email' in changes) set.email = changes.email ?? null;
    if ('emailNotifications' in changes) set.emailNotifications = changes.emailNotifications;
    if ('unlockedAchievementIds' in changes) {
      set.unlockedAchievementIds = changes.unlockedAchievementIds ?? [];
    }
    if ('role' in changes) set.role = changes.role;
    if ('bio' in changes) set.bio = changes.bio;
    if ('primaryCraft' in changes) set.primaryCraft = changes.primaryCraft;
    if ('avatarInitials' in changes) set.avatarInitials = changes.avatarInitials;
    if ('avatarBg' in changes) set.avatarBg = changes.avatarBg;
    if ('avatarText' in changes) set.avatarText = changes.avatarText;

    if (Object.keys(set).length === 0) {
      const current = await UserModel.findById(id, exec);
      if (!current) throw new Error(`User ${id} not found`);
      return current;
    }
    const [row] = await exec.update(users).set(set).where(eq(users.id, id)).returning();
    return toUser(row);
  },
};

