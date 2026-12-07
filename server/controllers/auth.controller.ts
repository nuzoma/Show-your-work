import type { Request, Response } from 'express';
import { RegisterInput, registerUser } from '../services/user.service';

/** Signs in by name, or creates the user (201) if the name is new. */
export async function register(req: Request, res: Response) {
  const { user, created } = await registerUser(req.body as RegisterInput);
  res.status(created ? 201 : 200).json({ user });
}
