import { and, asc, desc, eq, getTableColumns, isNull, SQL } from 'drizzle-orm';
import type { Notification } from '../../src/types.js';
import { db, Executor } from '../db/client.js';
import { notificationToRow, toNotification } from '../db/mappers.js';
import { notifications, projects } from '../db/schema.js';

export type { Notification, NotificationType } from '../../src/types.js';

/**
 * Notifications whose project still exists (not soft-deleted), newest first.
 * Notifications about a deleted project are never returned.
 */
function selectLive(exec: Executor, where?: SQL) {
  return exec
    .select(getTableColumns(notifications))
    .from(notifications)
    .innerJoin(projects, eq(notifications.projectId, projects.id))
    .where(where ? and(where, isNull(projects.deletedAt)) : isNull(projects.deletedAt))
    .orderBy(desc(notifications.createdAt), asc(notifications.id));
}

/** Data access for the `notifications` table. Lists are newest first. */
export const NotificationModel = {
  async all(exec: Executor = db): Promise<Notification[]> {
    const rows = await selectLive(exec);
    return rows.map(toNotification);
  },

  async forRecipient(recipientId: string, exec: Executor = db): Promise<Notification[]> {
    const rows = await selectLive(exec, eq(notifications.recipientId, recipientId));
    return rows.map(toNotification);
  },

  /** Undefined for an unknown id or a notification about a deleted project. */
  async findById(
    id: string | undefined,
    exec: Executor = db
  ): Promise<Notification | undefined> {
    if (!id) return undefined;
    const [row] = await selectLive(exec, eq(notifications.id, id)).limit(1);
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
