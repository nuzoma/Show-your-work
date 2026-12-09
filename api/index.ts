/**
 * Vercel entry: the whole JSON API as one function. vercel.json rewrites every
 * /api/* request here; Express routes it by its original path.
 * The frontend is built by `vite build` and served by Vercel as static files.
 * Local development uses server/index.ts (with listen) instead.
 */
import { createApiApp } from '../server/app.js';

export default createApiApp();
