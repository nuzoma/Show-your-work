import type { Request, Response } from 'express';
import { seedDemoForUser } from '../services/demo.service';

export function postSeedForUser(req: Request, res: Response) {
  const { userId } = req.body as { userId?: string };
  const result = seedDemoForUser(userId);
  res.status(201).json(result);
}
