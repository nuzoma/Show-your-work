import type { Request, Response } from 'express';
import { UpdateUserInput, updateUser } from '../services/user.service.js';
import { HttpError } from '../utils/HttpError.js';

/** Signed-in users may update only their own profile. */
export async function patchUser(req: Request, res: Response) {
  if (req.user && req.user.id !== req.params.id) {
    throw new HttpError(403, 'You can only update your own profile.');
  }
  const user = await updateUser(req.params.id, req.body as UpdateUserInput);
  res.json({ user });
}
