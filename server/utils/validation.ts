import { CRAFTS, Craft } from '../../src/types.js';
import { HttpError } from './HttpError.js';

export const MAX_TAGGED_REVIEWERS = 5;

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isCraft(value: unknown): value is Craft {
  return CRAFTS.includes(value as Craft);
}

/**
 * Keeps only ids of existing users other than the actor, removes duplicates,
 * and caps the list at MAX_TAGGED_REVIEWERS. Non-array input yields [].
 */
export function sanitizeReviewerIds(
  ids: unknown,
  actorId: string,
  existingUserIds: Set<string>
): string[] {
  if (!Array.isArray(ids)) return [];
  return Array.from(
    new Set(
      ids.filter(
        (uid): uid is string =>
          typeof uid === 'string' && uid !== actorId && existingUserIds.has(uid)
      )
    )
  ).slice(0, MAX_TAGGED_REVIEWERS);
}

const MAX_IMAGE_URL_LENGTH = 2048;

/**
 * An image URL as stored on a project or update: an https:// URL (uploads
 * live on Vercel Blob) or a /images/... path (the seed images in public/).
 * Returns undefined when empty. Inline data: URLs are refused with a 400.
 */
export function cleanImageUrl(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') {
    throw new HttpError(400, 'Image URL must be a string.');
  }
  const url = value.trim();
  if (!url) return undefined;
  if (/^data:/i.test(url)) {
    throw new HttpError(400, 'Upload the image first; inline data: images are not accepted.');
  }
  if (url.length > MAX_IMAGE_URL_LENGTH) {
    throw new HttpError(400, 'Image URL is too long.');
  }
  if (/^\/images\/[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(url) && !url.includes('..')) {
    return url;
  }
  try {
    if (new URL(url).protocol === 'https:') return url;
  } catch {
    // Not a URL; refused below.
  }
  throw new HttpError(400, 'Image URL must be an https:// link or a /images/ path.');
}

/** Trims a value and caps its length; returns undefined when empty. */
export function optionalText(value: string | undefined, maxLength?: number) {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  return maxLength === undefined ? trimmed : trimmed.slice(0, maxLength);
}
