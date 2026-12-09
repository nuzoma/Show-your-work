import { Router } from 'express';
import { patchHide, patchMark, postReport } from '../controllers/feedback.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireActor } from '../middleware/auth.js';

const router = Router();

router.patch('/:id/mark', requireActor, asyncHandler(patchMark));
router.patch('/:id/hide', requireActor, asyncHandler(patchHide));
router.post('/:id/report', requireActor, asyncHandler(postReport));

export default router;
