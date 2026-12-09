import type { Request, Response } from 'express';
import { actorIdFrom } from '../middleware/auth.js';
import type { FeedbackMark } from '../models/feedback.model.js';
import {
  createFeedback,
  CreateFeedbackInput,
  markFeedback,
  reportFeedback,
  setFeedbackHidden,
} from '../services/feedback.service.js';

/** POST /api/projects/:id/feedback — :id is the project id. */
export async function postFeedback(req: Request, res: Response) {
  const body = req.body as CreateFeedbackInput;
  const feedback = await createFeedback(req.params.id, {
    ...body,
    reviewerId: actorIdFrom(req, body.reviewerId),
  });
  res.status(201).json({ feedback });
}

export async function patchMark(req: Request, res: Response) {
  const { actorId, mark } = req.body as {
    actorId?: string;
    mark?: FeedbackMark | null;
  };
  const result = await markFeedback(req.params.id, actorIdFrom(req, actorId), mark);
  res.json(result);
}

export async function patchHide(req: Request, res: Response) {
  const { actorId, hidden } = req.body as {
    actorId?: string;
    hidden?: boolean;
  };
  const feedback = await setFeedbackHidden(req.params.id, actorIdFrom(req, actorId), hidden);
  res.json({ feedback });
}

export async function postReport(req: Request, res: Response) {
  const { reporterId, reason } = req.body as {
    reporterId?: string;
    reason?: string;
  };
  const feedback = await reportFeedback(req.params.id, actorIdFrom(req, reporterId), reason);
  res.json({ feedback });
}
