/**
 * True when a database error (or the error it wraps) is a unique-constraint
 * violation (Postgres code 23505), optionally on a specific constraint.
 * Drizzle wraps driver errors, so the cause chain is checked too.
 */
export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  let current: unknown = err;
  for (let depth = 0; current && depth < 5; depth += 1) {
    const e = current as { code?: string; constraint_name?: string; constraint?: string; cause?: unknown };
    if (e.code === '23505') {
      return !constraint || (e.constraint_name ?? e.constraint) === constraint;
    }
    current = e.cause;
  }
  return false;
}
