import type { Request, Response } from 'express';
import { handleImageUpload } from '../services/upload.service.js';

/** Issues a client token for a direct-to-Blob image upload. */
export async function postUpload(req: Request, res: Response) {
  res.json(await handleImageUpload(req, res));
}
