import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { DIST_DIR, IS_PRODUCTION, JSON_BODY_LIMIT } from './config/env';
import { ensureStore } from './db/store';
import { errorHandler } from './middleware/errorHandler';
import apiRoutes from './routes';

/**
 * Builds the Express app: JSON API under /api, then the frontend
 * (Vite middleware in development, the built dist/ folder in production).
 */
export async function createApp() {
  const app = express();
  app.use(express.json({ limit: JSON_BODY_LIMIT }));

  // Make sure the data file exists before the first request.
  ensureStore();

  app.use('/api', apiRoutes);
  app.use(errorHandler);

  if (!IS_PRODUCTION) {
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
