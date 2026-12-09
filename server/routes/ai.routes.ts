import { Router } from 'express';
import {
  postImproveDescription,
  postSuggestReviewers,
} from '../controllers/ai.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireActor } from '../middleware/auth.js';

const router = Router();

router.post('/improve-description', requireActor, asyncHandler(postImproveDescription));
router.post('/suggest-reviewers', requireActor, asyncHandler(postSuggestReviewers));

export default router;
