import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { DB_POOL_MAX, getDatabaseUrl } from '../config/env.js';
import * as schema from './schema.js';

const { url, pooled } = getDatabaseUrl();

/**
 * postgres-js connection pool. Behind a transaction-mode pooler (Neon's pooled
 * URL) named prepared statements are turned off, as the pooler may route each
 * statement to a different server connection.
 */
export const client = postgres(url, {
  max: DB_POOL_MAX,
  prepare: !pooled,
  onnotice: () => {},
});

export const db = drizzle(client, { schema });

export type Database = typeof db;
/** A transaction handle, as passed to db.transaction(async (tx) => …). */
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
/** Anything queries can run on: the pool or an open transaction. */
export type Executor = Database | Transaction;

/** Runs `select 1`; throws if the database can't be reached. */
export async function checkDb(): Promise<void> {
  await db.execute(sql`select 1`);
}

/** Closes all pooled connections (for scripts that should exit when done). */
export async function closeDb(): Promise<void> {
  await client.end({ timeout: 5 });
}
