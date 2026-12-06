import fs from 'fs';
import { DATA_DIR, STORE_PATH } from '../config/env';
import { createSeedData, StoreData } from './seed';

export type { StoreData } from './seed';

function writeStoreFile(data: StoreData) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

/**
 * Loads the JSON store from disk, creating it from seed data when it is
 * missing or malformed. This is the only reader of data/store.json.
 */
export function ensureStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const seed = createSeedData();
    writeStoreFile(seed);
    return seed;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as StoreData;
    if (!parsed.users || !parsed.projects || !parsed.feedback) {
      throw new Error('Malformed store');
    }
    if (!Array.isArray(parsed.notifications)) {
      parsed.notifications = [];
    }
    return parsed;
  } catch {
    const seed = createSeedData();
    writeStoreFile(seed);
    return seed;
  }
}

/** Persists the whole store back to disk. This is the only writer of data/store.json. */
export function saveStore(data: StoreData) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  writeStoreFile(data);
}
