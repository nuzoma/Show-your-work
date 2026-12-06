import { Router } from 'express';
import { getState } from '../controllers/state.controller';
import { asyncHandler } from '../middleware/asyncHandler';
import aiRoutes from './ai.routes';
import authRoutes from './auth.routes';
import demoRoutes from './demo.routes';
import feedbackRoutes from './feedback.routes';
import notificationRoutes from './notification.routes';
import projectRoutes from './project.routes';
import userRoutes from './user.routes';

/**
 * All API routes, mounted under /api in app.ts.
 *
 *   GET    /state
 *   POST   /auth/register
 *   PATCH  /users/:id
 *   POST   /projects
 *   PATCH  /projects/:id
 *   POST   /projects/:id/tag-reviewers
 *   POST   /projects/:id/updates
 *   POST   /projects/:id/feedback
 *   PATCH  /feedback/:id/mark
 *   PATCH  /feedback/:id/hide
 *   POST   /feedback/:id/report
 *   PATCH  /notifications/:id/read
 *   POST   /notifications/read-all
 *   POST   /demo/seed-for-user
 *   POST   /ai/improve-description
 *   POST   /ai/suggest-reviewers
 */
const router = Router();

router.get('/state', asyncHandler(getState));
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/projects', projectRoutes);
router.use('/feedback', feedbackRoutes);
router.use('/notifications', notificationRoutes);
router.use('/demo', demoRoutes);
router.use('/ai', aiRoutes);

export default router;
