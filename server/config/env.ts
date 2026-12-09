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

/**
 * Max size of incoming JSON bodies. Images are not sent inline: the browser
 * uploads them to Vercel Blob (POST /api/uploads) and sends only the URL.
 */
export const JSON_BODY_LIMIT = '100kb';

/** Image uploads (Vercel Blob): allowed types and the size limit. */
export const UPLOAD_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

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

/**
 * Transition flag (Phase 2 → 4). When true, a request without a token may
 * still name its actor in the body (actorId, authorId, …) and the old
 * name-only POST /api/auth/register works. Defaults to false.
 */
export const ALLOW_LEGACY_ACTOR_ID = process.env.ALLOW_LEGACY_ACTOR_ID?.trim() === 'true';

/** How long a sign-in session lasts. */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** How long a password reset link works. */
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
/** At most this many reset links per account per hour; extra requests send nothing. */
export const PASSWORD_RESET_MAX_PER_HOUR = 3;

export const MIN_PASSWORD_LENGTH = 8;
/** Upper bound so a huge password can't be used to make hashing slow. */
export const MAX_PASSWORD_LENGTH = 200;
