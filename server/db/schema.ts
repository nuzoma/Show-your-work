import {
  AnyPgColumn,
  boolean,
  index,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import { CRAFTS, Craft } from '../../src/types.js';

/*
 * Database schema. IDs are text and keep the app's existing formats
 * (`user-julian`, `proj-…`). All dates are timestamptz. Column names are snake_case.
 * API shapes are produced from these rows in ./mappers.ts.
 */

const createdAt = (name = 'created_at') =>
  timestamp(name, { withTimezone: true, mode: 'date' }).notNull().defaultNow();

const emptyTextArray = (name: string) =>
  text(name).array().notNull().default([]);

// ------------------------------------------------------------------ enums

export const craftEnum = pgEnum('craft', CRAFTS as [Craft, ...Craft[]]);

export const feedbackMarkEnum = pgEnum('feedback_mark', ['helpful', 'improved']);

// feedback_received and feedback_marked are used from Phase 3; added now to
// avoid a later enum migration.
export const notificationTypeEnum = pgEnum('notification_type', [
  'tagged',
  'mention',
  'achievement',
  'feedback_received',
  'feedback_marked',
]);

// ------------------------------------------------------------------ tables

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').unique(),
  emailNotifications: boolean('email_notifications').notNull().default(true),
  unlockedAchievementIds: emptyTextArray('unlocked_achievement_ids'),
  role: text('role').notNull(),
  bio: text('bio').notNull(),
  primaryCraft: craftEnum('primary_craft').notNull(),
  avatarInitials: text('avatar_initials').notNull(),
  avatarBg: text('avatar_bg').notNull(),
  avatarText: text('avatar_text').notNull(),
  joinedAt: createdAt('joined_at'),
  // scrypt hash (see server/utils/password.ts); null for users who can't log in.
  passwordHash: text('password_hash'),
});

/** Sign-in sessions. Only a SHA-256 hash of each token is stored. */
export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    createdAt: createdAt(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (t) => [index('sessions_user_id_idx').on(t.userId)]
);

/**
 * Password reset links. Only a SHA-256 hash of each token is stored. A token
 * works once (used_at) and only until expires_at (1 hour).
 */
export const passwordResets = pgTable(
  'password_resets',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    createdAt: createdAt(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true, mode: 'date' }),
  },
  (t) => [index('password_resets_user_id_idx').on(t.userId, t.createdAt)]
);

export const projects = pgTable(
  'projects',
  {
    id: text('id').primaryKey(),
    authorId: text('author_id')
      .notNull()
      .references(() => users.id),
    title: text('title').notNull(),
    craft: craftEnum('craft').notNull(),
    imageUrl: text('image_url'),
    liveUrl: text('live_url'),
    codeSnippet: text('code_snippet'),
    writingExcerpt: text('writing_excerpt'),
    description: text('description').notNull(),
    pinnedQuestion: text('pinned_question').notNull(),
    taggedReviewerIds: emptyTextArray('tagged_reviewer_ids'),
    // Created by the seed; left out of /api/stats.
    isSeeded: boolean('is_seeded').notNull().default(false),
    // Set by DELETE /api/projects/:id (soft delete). Deleted projects are left
    // out of every project lookup; their marked feedback still counts.
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
    createdAt: createdAt(),
  },
  (t) => [index('projects_author_id_idx').on(t.authorId)]
);

export const feedback = pgTable(
  'feedback',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    reviewerId: text('reviewer_id')
      .notNull()
      .references(() => users.id),
    craft: craftEnum('craft').notNull(),
    body: text('body').notNull(),
    nextStep: text('next_step'),
    pinX: real('pin_x'),
    pinY: real('pin_y'),
    mentionedUserIds: emptyTextArray('mentioned_user_ids'),
    mark: feedbackMarkEnum('mark'),
    markedAt: timestamp('marked_at', { withTimezone: true, mode: 'date' }),
    hidden: boolean('hidden').notNull().default(false),
    checkedByTeam: boolean('checked_by_team').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index('feedback_project_id_idx').on(t.projectId),
    index('feedback_reviewer_id_idx').on(t.reviewerId),
  ]
);

export const projectUpdates = pgTable(
  'project_updates',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    imageUrl: text('image_url'),
    note: text('note').notNull(),
    linkedFeedbackId: text('linked_feedback_id').references(
      (): AnyPgColumn => feedback.id,
      { onDelete: 'set null' }
    ),
    createdAt: createdAt(),
  },
  (t) => [index('project_updates_project_id_idx').on(t.projectId)]
);

export const feedbackReports = pgTable(
  'feedback_reports',
  {
    feedbackId: text('feedback_id')
      .notNull()
      .references(() => feedback.id, { onDelete: 'cascade' }),
    reporterId: text('reporter_id')
      .notNull()
      .references(() => users.id),
    reason: text('reason').notNull(),
    createdAt: createdAt(),
  },
  // One report per reporter per feedback item.
  (t) => [primaryKey({ name: 'feedback_reports_pk', columns: [t.feedbackId, t.reporterId] })]
);

export const notifications = pgTable(
  'notifications',
  {
    id: text('id').primaryKey(),
    recipientId: text('recipient_id')
      .notNull()
      .references(() => users.id),
    actorId: text('actor_id')
      .notNull()
      .references(() => users.id),
    type: notificationTypeEnum('type').notNull(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    feedbackId: text('feedback_id').references(() => feedback.id, { onDelete: 'cascade' }),
    message: text('message').notNull(),
    read: boolean('read').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index('notifications_recipient_id_idx').on(t.recipientId)]
);

export type UserRow = typeof users.$inferSelect;
export type ProjectRow = typeof projects.$inferSelect;
export type ProjectUpdateRow = typeof projectUpdates.$inferSelect;
export type FeedbackRow = typeof feedback.$inferSelect;
export type FeedbackReportRow = typeof feedbackReports.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
export type SessionRow = typeof sessions.$inferSelect;
