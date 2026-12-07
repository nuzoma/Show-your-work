/**
 * Captures what GET /api/state returns for fresh seed data and writes it to
 * scripts/baseline-state.json. Later phases compare against this file.
 *
 * Usage: start the server (bun run dev), then: bun run snapshot
 *        BASE_URL defaults to http://localhost:3000.
 *
 * JSON-store version: the server re-reads data/store.json on every request, so
 * "reset" means writing createSeedData() to that file. The file's previous
 * contents are restored afterwards so local data is not lost.
 * The server must be running from this folder so it uses the same data file.
 */
import fs from 'fs';
import path from 'path';
import { DATA_DIR, STORE_PATH } from '../server/config/env';
import { createSeedData } from '../server/db/seed';

const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const OUT_PATH = path.resolve(process.cwd(), 'scripts', 'baseline-state.json');

async function main() {
  const previous = fs.existsSync(STORE_PATH) ? fs.readFileSync(STORE_PATH, 'utf-8') : null;

  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(createSeedData(), null, 2), 'utf-8');

    const res = await fetch(`${BASE_URL}/api/state`);
    if (!res.ok) {
      throw new Error(`GET /api/state returned ${res.status}`);
    }
    const state = await res.json();

    fs.writeFileSync(OUT_PATH, JSON.stringify(state, null, 2) + '\n', 'utf-8');
    console.log(
      `Wrote ${path.relative(process.cwd(), OUT_PATH)}: ` +
        Object.entries(state)
          .map(([key, value]) => `${(value as unknown[]).length} ${key}`)
          .join(', ')
    );
  } finally {
    if (previous === null) {
      fs.rmSync(STORE_PATH, { force: true });
    } else {
      fs.writeFileSync(STORE_PATH, previous, 'utf-8');
    }
  }
}

main().catch((err) => {
  console.error(`Snapshot failed: ${(err as Error).message}`);
  process.exit(1);
});
