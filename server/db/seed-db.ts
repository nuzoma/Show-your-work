/**
 * Writes the seed data (createSeedData) to Postgres in one transaction.
 *
 *   bun run db:seed    seeds only if there are no users yet
 *   bun run db:reset   empties every table first, then seeds (refused in production)
 *
 * Every seeded project is marked is_seeded = true and every seeded feedback
 * row checked_by_team = true; /api/stats leaves both out.
 * Seeded users get the password in SEED_USER_PASSWORD so the team can log in
 * as them; without it they are created with no password (they can't log in).
 */
import 'dotenv/config';
import { sql } from 'drizzle-orm';
import { pathToFileURL } from 'url';
import { IS_PRODUCTION } from '../config/env.js';
import { hashPassword } from '../utils/password.js';
import { FeedbackModel } from '../models/feedback.model.js';
import { NotificationModel } from '../models/notification.model.js';
import { closeDb, db } from './client.js';
import { projectToRow, projectUpdateToRow, userToRow } from './mappers.js';
import { projects, projectUpdates, users } from './schema.js';
import { createSeedData } from './seed.js';

export interface SeedResult {
  seeded: boolean;
  reason?: string;
}

/** Host of the database being written to (no credentials), for logs. */
function databaseHost(): string {
  const raw = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL || '';
  try {
    return new URL(raw).hostname;
  } catch {
    return '(unknown host)';
  }
}

export async function seedDatabase(options: { reset?: boolean } = {}): Promise<SeedResult> {
  if (options.reset && IS_PRODUCTION) {
    throw new Error('Refusing to reset the database when NODE_ENV=production.');
  }

  const data = createSeedData();

  const seedPassword = process.env.SEED_USER_PASSWORD;
  if (!seedPassword) {
    console.warn(
      'Warning: SEED_USER_PASSWORD is not set. Seeded users are created without a password and cannot log in.'
    );
  }
  // Hashed before the transaction starts so it stays short. One hash (own salt) per user.
  const passwordHashes = seedPassword
    ? await Promise.all(data.users.map(() => hashPassword(seedPassword)))
    : data.users.map(() => null);

  return db.transaction(async (tx) => {
    if (options.reset) {
      await tx.execute(
        sql`truncate table password_resets, sessions, notifications, feedback_reports, project_updates, feedback, projects, users restart identity cascade`
      );
    } else {
      const [existing] = await tx.select({ id: users.id }).from(users).limit(1);
      if (existing) {
        return { seeded: false, reason: 'users already exist' };
      }
    }

    await tx
      .insert(users)
      .values(data.users.map((u, i) => ({ ...userToRow(u), passwordHash: passwordHashes[i] })));
    // Projects, then feedback (with its reports), then project updates,
    // which can link to feedback.
    await tx
      .insert(projects)
      .values(data.projects.map((p) => projectToRow(p, { isSeeded: true })));
    await FeedbackModel.insertMany(data.feedback, tx, { checkedByTeam: true });
    const updates = data.projects.flatMap((p) =>
      p.updates.map((u) => projectUpdateToRow(p.id, u))
    );
    if (updates.length > 0) {
      await tx.insert(projectUpdates).values(updates);
    }
    await NotificationModel.insertMany(data.notifications, tx);

    return { seeded: true };
  });
}

async function main() {
  const reset = process.argv.includes('--reset');
  console.log(`${reset ? 'Resetting and seeding' : 'Seeding'} database on ${databaseHost()}…`);
  try {
    const result = await seedDatabase({ reset });
    console.log(result.seeded ? 'Done: seed data inserted.' : `Skipped: ${result.reason}.`);
  } finally {
    await closeDb();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((err) => {
    console.error(`Seeding failed: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
