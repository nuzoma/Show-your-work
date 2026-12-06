import type { Request, Response } from 'express';
import { UpdateUserInput, updateUser } from '../services/user.service';

export function patchUser(req: Request, res: Response) {
  const user = updateUser(req.params.id, req.body as UpdateUserInput);
  res.json({ user });
}
