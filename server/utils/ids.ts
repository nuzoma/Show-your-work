/** Generates an id like `proj-mf3k2a1b` from the current timestamp. */
export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}`;
}

/** Same as createId, plus a short random suffix so ids made in one loop do not collide. */
export function createUniqueId(prefix: string): string {
  return `${createId(prefix)}-${Math.random().toString(36).slice(2, 6)}`;
}
