import { Router } from 'express';
import {
  postImproveDescription,
  postSuggestReviewers,
} from '../controllers/ai.controller';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

router.post('/improve-description', asyncHandler(postImproveDescription));
router.post('/suggest-reviewers', asyncHandler(postSuggestReviewers));

export default router;
