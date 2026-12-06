import type { Notification } from '../../src/types';
import type { StoreData } from '../db/store';

export type { Notification, NotificationType } from '../../src/types';

/** Data access for the `notifications` collection of the store (newest first). */
export const NotificationModel = {
  all(store: StoreData): Notification[] {
    return store.notifications || [];
  },

  findById(store: StoreData, id: string | undefined): Notification | undefined {
    return store.notifications.find((n) => n.id === id);
  },

  prepend(store: StoreData, notification: Notification): void {
    store.notifications.unshift(notification);
  },

  markAllReadFor(store: StoreData, recipientId: string): void {
    for (const notif of store.notifications) {
      if (notif.recipientId === recipientId) {
        notif.read = true;
      }
    }
  },
};
