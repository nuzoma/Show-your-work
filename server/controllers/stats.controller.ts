import type { Request, Response } from 'express';
import { getDemoStats } from '../services/stats.service.js';

export async function getStats(_req: Request, res: Response) {
  res.json(await getDemoStats());
}
