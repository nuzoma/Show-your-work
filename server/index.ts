// Load .env before any other module reads process.env.
import 'dotenv/config';
import { HOST, PORT } from './config/env.js';

async function startServer() {
  // Loaded dynamically so a missing DATABASE_URL is reported clearly below.
  try {
    const { checkDb } = await import('./db/client.js');
    await checkDb();
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    console.error(
      `Cannot start: the database is unreachable (${reason}).\n` +
        'Check DATABASE_URL in .env and that the database is running, then run `bun run db:migrate`.'
    );
    process.exit(1);
  }

  const { createApp } = await import('./app.js');
  const app = await createApp();
  app.listen(PORT, HOST, () => {
    console.log(`Show Your Work server running at http://localhost:${PORT}`);
  });
}

startServer();
