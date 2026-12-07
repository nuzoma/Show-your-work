import type { Request, Response } from 'express';
import { UpdateUserInput, updateUser } from '../services/user.service';

export async function patchUser(req: Request, res: Response) {
  const user = await updateUser(req.params.id, req.body as UpdateUserInput);
  res.json({ user });
}
