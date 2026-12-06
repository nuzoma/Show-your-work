import type { Request, Response } from 'express';
import { getAppState } from '../services/state.service';

export function getState(_req: Request, res: Response) {
  res.json(getAppState());
}
