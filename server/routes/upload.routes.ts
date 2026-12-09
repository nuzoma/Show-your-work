import { Router } from 'express';
import { postUpload } from '../controllers/upload.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();

// The sign-in check runs inside the upload handler (onBeforeGenerateToken).
router.post('/', asyncHandler(postUpload));

export default router;
