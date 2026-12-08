import { Router } from 'express';
import {
  getMe,
  postLogin,
  postLogout,
  postSignup,
  register,
} from '../controllers/auth.controller';
import { asyncHandler } from '../middleware/asyncHandler';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.post('/signup', asyncHandler(postSignup));
router.post('/login', asyncHandler(postLogin));
router.post('/logout', requireAuth, asyncHandler(postLogout));
router.get('/me', requireAuth, asyncHandler(getMe));
// Legacy name-only sign-in; answers 410 unless ALLOW_LEGACY_ACTOR_ID=true.
router.post('/register', asyncHandler(register));

export default router;
