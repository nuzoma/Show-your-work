import type { Request, Response } from 'express';
import { RegisterInput, registerUser } from '../services/user.service';

/** Signs in by name, or creates the user (201) if the name is new. */
export function register(req: Request, res: Response) {
  const { user, created } = registerUser(req.body as RegisterInput);
  res.status(created ? 201 : 200).json({ user });
}
