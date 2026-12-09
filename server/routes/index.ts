import { Router } from 'express';
import { getState } from '../controllers/state.controller';
import { asyncHandler } from '../middleware/asyncHandler';
import { optionalAuth } from '../middleware/auth';
import aiRoutes from './ai.routes';
import authRoutes from './auth.routes';
import feedbackRoutes from './feedback.routes';
import notificationRoutes from './notification.routes';
import projectRoutes from './project.routes';
import statsRoutes from './stats.routes';
import userRoutes from './user.routes';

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

export default router;
