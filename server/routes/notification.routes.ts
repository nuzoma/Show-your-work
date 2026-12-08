import { Router } from 'express';
import {
  getNotifications,
  patchRead,
  postReadAll,
} from '../controllers/notification.controller';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireActor, requireAuth } from '../middleware/auth';

const router = Router();

router.get('/', requireAuth, asyncHandler(getNotifications));
router.post('/read-all', requireActor, asyncHandler(postReadAll));
router.patch('/:id/read', requireActor, asyncHandler(patchRead));

export default router;
