import path from 'path';

/**
 * Central place for runtime configuration.
 * Secrets (GEMINI_API_KEY, SMTP_*) are read lazily by the services that use
 * them, so changes to process.env at runtime are still picked up.
 */
export const PORT = 3000;
export const HOST = '0.0.0.0';

export const IS_PRODUCTION = process.env.NODE_ENV === 'production';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const STORE_PATH = path.join(DATA_DIR, 'store.json');
export const DIST_DIR = path.resolve(process.cwd(), 'dist');

/** Max size of incoming JSON bodies (images are sent inline as data URLs). */
export const JSON_BODY_LIMIT = '8mb';
