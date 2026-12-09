import { Router } from 'express';
import { postFeedback } from '../controllers/feedback.controller.js';
import {
  deleteProjectById,
  patchProject,
  postProject,
  postProjectUpdate,
  postTagReviewers,
} from '../controllers/project.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireActor } from '../middleware/auth.js';

const router = Router();

router.post('/', requireActor, asyncHandler(postProject));
router.patch('/:id', requireActor, asyncHandler(patchProject));
router.delete('/:id', requireActor, asyncHandler(deleteProjectById));
router.post('/:id/tag-reviewers', requireActor, asyncHandler(postTagReviewers));
router.post('/:id/updates', requireActor, asyncHandler(postProjectUpdate));
router.post('/:id/feedback', requireActor, asyncHandler(postFeedback));

export default router;
