import path from 'path';

/**
 * Central place for runtime configuration.
 * Secrets (GEMINI_API_KEY, SMTP_*) are read lazily by the services that use
 * them, so changes to process.env at runtime are still picked up.
 */
export const PORT = 3000;
export const HOST = '0.0.0.0';

export const IS_PRODUCTION = process.env.NODE_ENV === 'production';

export const DIST_DIR = path.resolve(process.cwd(), 'dist');

/** Max size of incoming JSON bodies (images are sent inline as data URLs). */
export const JSON_BODY_LIMIT = '8mb';

/** Max connections in the Postgres pool (use 1 on serverless). */
export const DB_POOL_MAX = (() => {
  const n = Number.parseInt(process.env.DB_POOL_MAX || '', 10);
  return Number.isFinite(n) && n > 0 ? n : 10;
})();

/** Neon pooled hosts look like `ep-name-123-pooler.region.aws.neon.tech`. */
function isNeonPoolerUrl(url: string): boolean {
  try {
    return new URL(url).hostname.split('.')[0].endsWith('-pooler');
  } catch {
    return false;
  }
}

/**
 * The URL the app connects with: DATABASE_URL_POOLED when set (Neon pooler,
 * used on Vercel), otherwise DATABASE_URL (direct connection, used locally).
 * Migrations always use DATABASE_URL (see drizzle.config.ts).
 */
export function getDatabaseUrl(): { url: string; pooled: boolean } {
  const pooledUrl = process.env.DATABASE_URL_POOLED?.trim();
  if (pooledUrl) return { url: pooledUrl, pooled: true };

  const directUrl = process.env.DATABASE_URL?.trim();
  if (directUrl) return { url: directUrl, pooled: isNeonPoolerUrl(directUrl) };

  throw new Error(
    'DATABASE_URL is not set. Add it to .env (see .env.example) before starting the server.'
  );
}
