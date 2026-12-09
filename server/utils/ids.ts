/**
 * Generates an id like `proj-mf3k2a1b-x7q2`: a base-36 timestamp plus a short
 * random suffix, so two records made in the same millisecond don't collide.
 */
export function createUniqueId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
