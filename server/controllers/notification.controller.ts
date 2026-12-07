import type { Request, Response } from 'express';
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service';

export async function patchRead(req: Request, res: Response) {
  const { userId } = req.body as { userId?: string };
  const notification = await markNotificationRead(req.params.id, userId);
  res.json({ notification });
}

export async function postReadAll(req: Request, res: Response) {
  const { userId } = req.body as { userId?: string };
  await markAllNotificationsRead(userId);
  res.json({ ok: true });
}
