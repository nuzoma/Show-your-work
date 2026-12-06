// Load .env before any other module reads process.env.
import 'dotenv/config';
import { createApp } from './app';
import { HOST, PORT } from './config/env';

async function startServer() {
  const app = await createApp();
  app.listen(PORT, HOST, () => {
    console.log(`Show Your Work server running at http://localhost:${PORT}`);
  });
}

startServer();
