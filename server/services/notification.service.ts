import { db, Executor } from '../db/client.js';
import { Notification, NotificationModel, NotificationType } from '../models/notification.model.js';
import { UserModel } from '../models/user.model.js';
import { HttpError } from '../utils/HttpError.js';
import { createUniqueId } from '../utils/ids.js';

interface NewNotification {
  recipientId: string;
  actorId: string;
  type: NotificationType;
  projectId: string;
  feedbackId?: string;
  message: string;
  createdAt: string;
}

/**
 * Creates an unread notification. Pass the open transaction as `exec` so it
 * is saved (or rolled back) together with the change that caused it.
 */
export async function addNotification(
  input: NewNotification,
  exec: Executor = db
): Promise<Notification> {
  const notification: Notification = {
    id: createUniqueId('notif'),
    recipientId: input.recipientId,
    actorId: input.actorId,
    type: input.type,
    projectId: input.projectId,
    feedbackId: input.feedbackId,
    message: input.message,
    read: false,
    createdAt: input.createdAt,
  };
  await NotificationModel.insert(notification, exec);
  return notification;
}

/** Creates several unread notifications in one insert. */
export async function addNotifications(inputs: NewNotification[], exec: Executor = db): Promise<void> {
  await NotificationModel.insertMany(
    inputs.map((input) => ({
      id: createUniqueId('notif'),
      recipientId: input.recipientId,
      actorId: input.actorId,
      type: input.type,
      projectId: input.projectId,
      feedbackId: input.feedbackId,
      message: input.message,
      read: false,
      createdAt: input.createdAt,
    })),
    exec
  );
}

/** The user's own notifications, newest first. */
export async function listNotifications(userId: string): Promise<Notification[]> {
  return NotificationModel.forRecipient(userId);
}

export async function markNotificationRead(
  id: string,
  userId: string | undefined
): Promise<Notification> {
  const notif = await NotificationModel.findById(id);
  if (!notif) {
    throw new HttpError(404, 'Notification not found.');
  }
  if (!userId || notif.recipientId !== userId) {
    throw new HttpError(403, 'Not authorized to update this notification.');
  }
  return NotificationModel.markRead(id);
}

export async function markAllNotificationsRead(userId: string | undefined): Promise<void> {
  if (!userId || !(await UserModel.exists(userId))) {
    throw new HttpError(401, 'Please sign in first.');
  }
  await NotificationModel.markAllReadFor(userId);
}
