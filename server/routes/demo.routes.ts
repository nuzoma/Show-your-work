import { Router } from 'express';
import { postSeedForUser } from '../controllers/demo.controller';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireActor } from '../middleware/auth';

const router = Router();

router.post('/seed-for-user', requireActor, asyncHandler(postSeedForUser));

export default router;
