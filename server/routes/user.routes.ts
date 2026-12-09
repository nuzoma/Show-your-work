import { Router } from 'express';
import { patchUser } from '../controllers/user.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireActor } from '../middleware/auth.js';

const router = Router();

router.patch('/:id', requireActor, asyncHandler(patchUser));

export default router;
