import type { Request, Response } from 'express';
import { actorIdFrom } from '../middleware/auth.js';
import {
  improveDescription,
  ImproveDescriptionInput,
  suggestReviewers,
  SuggestReviewersInput,
} from '../services/ai.service.js';

export async function postImproveDescription(req: Request, res: Response) {
  const result = await improveDescription(req.body as ImproveDescriptionInput);
  res.json(result);
}

export async function postSuggestReviewers(req: Request, res: Response) {
  const body = req.body as SuggestReviewersInput;
  // Never suggest the person asking. With a token the body value is ignored.
  const suggestions = await suggestReviewers({
    ...body,
    excludeUserId: actorIdFrom(req, body.excludeUserId),
  });
  res.json({ suggestions });
}
