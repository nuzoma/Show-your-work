import { Router } from 'express';
import { postSeedForUser } from '../controllers/demo.controller';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

router.post('/seed-for-user', asyncHandler(postSeedForUser));

export default router;
