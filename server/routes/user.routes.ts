import { Router } from 'express';
import { patchUser } from '../controllers/user.controller';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireActor } from '../middleware/auth';

const router = Router();

router.patch('/:id', requireActor, asyncHandler(patchUser));

export default router;
