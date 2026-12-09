import type { Request, Response } from 'express';
import { isLegacyRequest } from '../middleware/auth.js';
import { getAppState, StateViewer } from '../services/state.service.js';

export async function getState(req: Request, res: Response) {
  const viewer: StateViewer = req.user
    ? { kind: 'signedIn', userId: req.user.id }
    : isLegacyRequest(req)
      ? { kind: 'legacy' }
      : { kind: 'anonymous' };
  res.json(await getAppState(viewer));
}
