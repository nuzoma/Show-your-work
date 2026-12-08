import { asc, desc, eq } from 'drizzle-orm';
import type { Notification } from '../../src/types';
import { db, Executor } from '../db/client';
import { notificationToRow, toNotification } from '../db/mappers';
import { notifications } from '../db/schema';

export type { Notification, NotificationType } from '../../src/types';

/** Data access for the `notifications` table. Lists are newest first. */
export const NotificationModel = {
  async all(exec: Executor = db): Promise<Notification[]> {
    const rows = await exec
      .select()
      .from(notifications)
      .orderBy(desc(notifications.createdAt), asc(notifications.id));
    return rows.map(toNotification);
  },

  async forRecipient(recipientId: string, exec: Executor = db): Promise<Notification[]> {
    const rows = await exec
      .select()
      .from(notifications)
      .where(eq(notifications.recipientId, recipientId))
      .orderBy(desc(notifications.createdAt), asc(notifications.id));
    return rows.map(toNotification);
  },

  async findById(
    id: string | undefined,
    exec: Executor = db
  ): Promise<Notification | undefined> {
    if (!id) return undefined;
    const [row] = await exec
      .select()
      .from(notifications)
      .where(eq(notifications.id, id))
      .limit(1);
    return row ? toNotification(row) : undefined;
  },

  async insertMany(list: Notification[], exec: Executor = db): Promise<void> {
    if (list.length === 0) return;
    await exec.insert(notifications).values(list.map(notificationToRow));
  },

  async insert(notification: Notification, exec: Executor = db): Promise<void> {
    await NotificationModel.insertMany([notification], exec);
  },

  async markRead(id: string, exec: Executor = db): Promise<Notification> {
    const [row] = await exec
      .update(notifications)
      .set({ read: true })
      .where(eq(notifications.id, id))
      .returning();
    return toNotification(row);
  },

  async markAllReadFor(recipientId: string, exec: Executor = db): Promise<void> {
    await exec
      .update(notifications)
      .set({ read: true })
      .where(eq(notifications.recipientId, recipientId));
  },
};
