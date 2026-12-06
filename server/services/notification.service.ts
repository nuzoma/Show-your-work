import { ensureStore, saveStore, StoreData } from '../db/store';
import { Notification, NotificationModel, NotificationType } from '../models/notification.model';
import { UserModel } from '../models/user.model';
import { HttpError } from '../utils/HttpError';
import { createUniqueId } from '../utils/ids';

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
 * Builds an unread notification and adds it to the front of the store's list.
 * Does not save the store: the caller saves once its whole change is done.
 */
export function addNotification(store: StoreData, input: NewNotification): Notification {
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
  NotificationModel.prepend(store, notification);
  return notification;
}

export function markNotificationRead(id: string, userId: string | undefined): Notification {
  const store = ensureStore();
  const notif = NotificationModel.findById(store, id);
  if (!notif) {
    throw new HttpError(404, 'Notification not found.');
  }
  if (!userId || notif.recipientId !== userId) {
    throw new HttpError(403, 'Not authorized to update this notification.');
  }
  notif.read = true;
  saveStore(store);
  return notif;
}

export function markAllNotificationsRead(userId: string | undefined): void {
  const store = ensureStore();
  if (!userId || !UserModel.exists(store, userId)) {
    throw new HttpError(401, 'Please sign in first.');
  }
  NotificationModel.markAllReadFor(store, userId);
  saveStore(store);
}
