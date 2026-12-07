/**
 * Writes the seed data (createSeedData) to Postgres in one transaction.
 *
 *   bun run db:seed    seeds only if there are no users yet
 *   bun run db:reset   empties every table first, then seeds (refused in production)
 *
 * Every seeded feedback row is marked checked_by_team = true.
 */
import 'dotenv/config';
import { sql } from 'drizzle-orm';
import { pathToFileURL } from 'url';
import { IS_PRODUCTION } from '../config/env';
import { FeedbackModel } from '../models/feedback.model';
import { NotificationModel } from '../models/notification.model';
import { closeDb, db } from './client';
import { projectToRow, projectUpdateToRow, userToRow } from './mappers';
import { projects, projectUpdates, users } from './schema';
import { createSeedData } from './seed';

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

  return db.transaction(async (tx) => {
    if (options.reset) {
      await tx.execute(
        sql`truncate table notifications, feedback_reports, project_updates, feedback, projects, users restart identity cascade`
      );
    } else {
      const [existing] = await tx.select({ id: users.id }).from(users).limit(1);
      if (existing) {
        return { seeded: false, reason: 'users already exist' };
      }
    }

    await tx.insert(users).values(data.users.map(userToRow));
    // Projects, then feedback (with its reports), then project updates,
    // which can link to feedback.
    await tx.insert(projects).values(data.projects.map(projectToRow));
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
