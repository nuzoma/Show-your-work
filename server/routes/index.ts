import { Router } from 'express';
import { getState } from '../controllers/state.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { optionalAuth } from '../middleware/auth.js';
import aiRoutes from './ai.routes.js';
import authRoutes from './auth.routes.js';
import feedbackRoutes from './feedback.routes.js';
import notificationRoutes from './notification.routes.js';
import projectRoutes from './project.routes.js';
import statsRoutes from './stats.routes.js';
import uploadRoutes from './upload.routes.js';
import userRoutes from './user.routes.js';

/**
 * All API routes, mounted under /api in app.ts.
 * Every request first goes through optionalAuth (reads the bearer token).
 * Writes use requireActor: a valid token, or body ids while
 * ALLOW_LEGACY_ACTOR_ID=true. [auth] = token required.
 *
 *   GET    /state                      (fields depend on who asks)
 *   POST   /auth/signup
 *   POST   /auth/login
 *   POST   /auth/forgot-password       (always 200, same message)
 *   POST   /auth/reset-password
 *   POST   /auth/logout                [auth]
 *   GET    /auth/me                    [auth]
 *   POST   /auth/register              (legacy only)
 *   PATCH  /users/:id
 *   POST   /projects
 *   PATCH  /projects/:id
 *   DELETE /projects/:id              (creator only; soft delete)
 *   POST   /projects/:id/tag-reviewers
 *   POST   /projects/:id/updates
 *   POST   /projects/:id/feedback
 *   PATCH  /feedback/:id/mark
 *   PATCH  /feedback/:id/hide
 *   POST   /feedback/:id/report
 *   GET    /notifications              [auth]
 *   PATCH  /notifications/:id/read
 *   POST   /notifications/read-all
 *   GET    /stats
 *   POST   /ai/improve-description     (actor required)
 *   POST   /ai/suggest-reviewers       (actor required)
 *   POST   /uploads                    [auth] client token for a Vercel Blob image upload
 */
const router = Router();

router.use(optionalAuth);
router.get('/state', asyncHandler(getState));
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/projects', projectRoutes);
router.use('/feedback', feedbackRoutes);
router.use('/notifications', notificationRoutes);
router.use('/stats', statsRoutes);
router.use('/ai', aiRoutes);
router.use('/uploads', uploadRoutes);

export default router;
