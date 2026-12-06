import type { Request, Response } from 'express';
import {
  improveDescription,
  ImproveDescriptionInput,
  suggestReviewers,
  SuggestReviewersInput,
} from '../services/ai.service';

export async function postImproveDescription(req: Request, res: Response) {
  const result = await improveDescription(req.body as ImproveDescriptionInput);
  res.json(result);
}

export async function postSuggestReviewers(req: Request, res: Response) {
  const suggestions = await suggestReviewers(req.body as SuggestReviewersInput);
  res.json({ suggestions });
}
