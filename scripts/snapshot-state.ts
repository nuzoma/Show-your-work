/**
 * Resets the database to fresh seed data, calls GET /api/state, and writes the
 * response to a JSON file (default scripts/baseline-state.json).
 *
 * Usage: start the server (bun run dev), then:
 *   bun run snapshot                        overwrite the baseline
 *   bun run snapshot --out path/to/file.json   write elsewhere (to compare with the baseline)
 *
 * BASE_URL defaults to http://localhost:3000. The server must use the same
 * database as this script (DATABASE_URL in .env). Resetting is refused when
 * NODE_ENV=production. Never point this at the production database.
 */
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { closeDb } from '../server/db/client';
import { seedDatabase } from '../server/db/seed-db';

const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');

function outputPath(): string {
  const i = process.argv.indexOf('--out');
  const given = i >= 0 ? process.argv[i + 1] : undefined;
  return path.resolve(process.cwd(), given || path.join('scripts', 'baseline-state.json'));
}

async function main() {
  const outPath = outputPath();
  try {
    await seedDatabase({ reset: true });
  } finally {
    await closeDb();
  }

  const res = await fetch(`${BASE_URL}/api/state`);
  if (!res.ok) {
    throw new Error(`GET /api/state returned ${res.status}`);
  }
  const state = await res.json();

  fs.writeFileSync(outPath, JSON.stringify(state, null, 2) + '\n', 'utf-8');
  console.log(
    `Wrote ${path.relative(process.cwd(), outPath)}: ` +
      Object.entries(state)
        .map(([key, value]) => `${(value as unknown[]).length} ${key}`)
        .join(', ')
  );
}

main().catch((err) => {
  console.error(`Snapshot failed: ${(err as Error).message}`);
  process.exit(1);
});
