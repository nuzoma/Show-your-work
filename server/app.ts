import express from 'express';
import path from 'path';
import { DIST_DIR, IS_PRODUCTION, JSON_BODY_LIMIT } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import apiRoutes from './routes/index.js';

/**
 * The JSON API under /api, without the frontend. This is what runs on Vercel
 * (api/index.ts), where the built frontend is served as static files.
 */
export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: JSON_BODY_LIMIT }));

  app.use('/api', apiRoutes);
  app.use(errorHandler);
  return app;
}

/**
 * The full local server: the API, then the frontend (Vite middleware in
 * development, the built dist/ folder in production). Used by server/index.ts.
 */
export async function createApp() {
  const app = createApiApp();

  if (!IS_PRODUCTION) {
    // Loaded only in development, so production never needs the vite package.
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  return app;
}
