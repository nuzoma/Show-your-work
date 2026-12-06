import type { Request, Response } from 'express';
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service';

export function patchRead(req: Request, res: Response) {
  const { userId } = req.body as { userId?: string };
  const notification = markNotificationRead(req.params.id, userId);
  res.json({ notification });
}

export function postReadAll(req: Request, res: Response) {
  const { userId } = req.body as { userId?: string };
  markAllNotificationsRead(userId);
  res.json({ ok: true });
}
