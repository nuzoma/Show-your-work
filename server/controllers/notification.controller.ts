import type { Request, Response } from 'express';
import { actorIdFrom } from '../middleware/auth.js';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service.js';

/** The signed-in user's notifications (requireAuth). */
export async function getNotifications(req: Request, res: Response) {
  const notifications = await listNotifications(req.user!.id);
  res.json({ notifications });
}

export async function patchRead(req: Request, res: Response) {
  const { userId } = req.body as { userId?: string };
  const notification = await markNotificationRead(req.params.id, actorIdFrom(req, userId));
  res.json({ notification });
}

export async function postReadAll(req: Request, res: Response) {
  const { userId } = req.body as { userId?: string };
  await markAllNotificationsRead(actorIdFrom(req, userId));
  res.json({ ok: true });
}
