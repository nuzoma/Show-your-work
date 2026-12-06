import { Router } from 'express';
import { patchUser } from '../controllers/user.controller';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

router.patch('/:id', asyncHandler(patchUser));

export default router;
