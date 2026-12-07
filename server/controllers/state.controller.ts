import type { Request, Response } from 'express';
import { getAppState } from '../services/state.service';

export async function getState(_req: Request, res: Response) {
  res.json(await getAppState());
}
