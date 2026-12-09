import { CRAFTS, Craft } from '../../src/types.js';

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

/** Trims a value and caps its length; returns undefined when empty. */
export function optionalText(value: string | undefined, maxLength?: number) {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  return maxLength === undefined ? trimmed : trimmed.slice(0, maxLength);
}
