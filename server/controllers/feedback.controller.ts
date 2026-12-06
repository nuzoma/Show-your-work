import type { Request, Response } from 'express';
import type { FeedbackMark } from '../models/feedback.model';
import {
  createFeedback,
  CreateFeedbackInput,
  markFeedback,
  reportFeedback,
  setFeedbackHidden,
} from '../services/feedback.service';

/** POST /api/projects/:id/feedback — :id is the project id. */
export function postFeedback(req: Request, res: Response) {
  const feedback = createFeedback(req.params.id, req.body as CreateFeedbackInput);
  res.status(201).json({ feedback });
}

export async function patchMark(req: Request, res: Response) {
  const { actorId, mark } = req.body as {
    actorId?: string;
    mark?: FeedbackMark | null;
  };
  const result = await markFeedback(req.params.id, actorId, mark);
  res.json(result);
}

export function patchHide(req: Request, res: Response) {
  const { actorId, hidden } = req.body as {
    actorId?: string;
    hidden?: boolean;
  };
  const feedback = setFeedbackHidden(req.params.id, actorId, hidden);
  res.json({ feedback });
}

export function postReport(req: Request, res: Response) {
  const { reporterId, reason } = req.body as {
    reporterId?: string;
    reason?: string;
  };
  const feedback = reportFeedback(req.params.id, reporterId, reason);
  res.json({ feedback });
}
