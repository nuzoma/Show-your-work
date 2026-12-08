import { Router } from 'express';
import {
  postImproveDescription,
  postSuggestReviewers,
} from '../controllers/ai.controller';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireActor } from '../middleware/auth';

const router = Router();

router.post('/improve-description', requireActor, asyncHandler(postImproveDescription));
router.post('/suggest-reviewers', requireActor, asyncHandler(postSuggestReviewers));

export default router;
