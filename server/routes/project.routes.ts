import { Router } from 'express';
import { postFeedback } from '../controllers/feedback.controller';
import {
  patchProject,
  postProject,
  postProjectUpdate,
  postTagReviewers,
} from '../controllers/project.controller';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

router.post('/', asyncHandler(postProject));
router.patch('/:id', asyncHandler(patchProject));
router.post('/:id/tag-reviewers', asyncHandler(postTagReviewers));
router.post('/:id/updates', asyncHandler(postProjectUpdate));
router.post('/:id/feedback', asyncHandler(postFeedback));

export default router;
