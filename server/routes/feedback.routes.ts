import { Router } from 'express';
import { patchHide, patchMark, postReport } from '../controllers/feedback.controller';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

router.patch('/:id/mark', asyncHandler(patchMark));
router.patch('/:id/hide', asyncHandler(patchHide));
router.post('/:id/report', asyncHandler(postReport));

export default router;
