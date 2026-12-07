import type { Request, Response } from 'express';
import { seedDemoForUser } from '../services/demo.service';

export async function postSeedForUser(req: Request, res: Response) {
  const { userId } = req.body as { userId?: string };
  const result = await seedDemoForUser(userId);
  res.status(201).json(result);
}
