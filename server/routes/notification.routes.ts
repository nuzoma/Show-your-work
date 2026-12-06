import { Router } from 'express';
import { patchRead, postReadAll } from '../controllers/notification.controller';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

// Registered before '/:id/read' for readability; the paths cannot clash anyway.
router.post('/read-all', asyncHandler(postReadAll));
router.patch('/:id/read', asyncHandler(patchRead));

export default router;
