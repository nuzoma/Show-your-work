import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

// Migrations always use the direct connection (DATABASE_URL), never the pooler.
const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error('DATABASE_URL is not set. Add it to .env (see .env.example).');
}

export default defineConfig({
  schema: './server/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: { url },
  strict: true,
  verbose: true,
});
