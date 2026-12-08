import type {
  Craft,
  Feedback,
  FeedbackReport,
  Notification,
  Project,
  ProjectUpdate,
  User,
} from '../../src/types';
import type {
  feedback,
  feedbackReports,
  FeedbackReportRow,
  FeedbackRow,
  notifications,
  NotificationRow,
  projects,
  ProjectRow,
  projectUpdates,
  ProjectUpdateRow,
  users,
  UserRow,
} from './schema';

/*
 * Converts between database rows and the API types in src/types.ts.
 * API output must look exactly like the JSON-store version did:
 *  - dates are ISO strings
 *  - nullable columns that are optional in types.ts are omitted (undefined), not null;
 *    `mark` is the exception and stays `null`
 *  - empty id arrays that are optional in types.ts are omitted
 */

const iso = (d: Date) => d.toISOString();
const optional = <T>(v: T | null): T | undefined => (v === null ? undefined : v);
const optionalDate = (d: Date | null) => (d === null ? undefined : iso(d));
const nonEmpty = (ids: string[]) => (ids.length > 0 ? ids : undefined);
const toDate = (s: string) => new Date(s);

// ------------------------------------------------------------------ rows → API

export function toUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: optional(row.email),
    emailNotifications: row.emailNotifications,
    unlockedAchievementIds: row.unlockedAchievementIds,
    role: row.role,
    bio: row.bio,
    primaryCraft: row.primaryCraft,
    avatarInitials: row.avatarInitials,
    avatarBg: row.avatarBg,
    avatarText: row.avatarText,
    joinedAt: iso(row.joinedAt),
  };
}

/**
 * A user as other people may see them: without `email` and
 * `emailNotifications`. (password_hash is never part of an API user.)
 */
export function toPublicUser(user: User): User {
  const { email: _email, emailNotifications: _notifications, ...rest } = user;
  return rest;
}

export function toProjectUpdate(row: ProjectUpdateRow): ProjectUpdate {
  return {
    id: row.id,
    imageUrl: optional(row.imageUrl),
    note: row.note,
    linkedFeedbackId: optional(row.linkedFeedbackId),
    createdAt: iso(row.createdAt),
  };
}

/** `updates` must already be newest first. */
export function toProject(row: ProjectRow, updates: ProjectUpdateRow[]): Project {
  return {
    id: row.id,
    authorId: row.authorId,
    title: row.title,
    craft: row.craft,
    imageUrl: optional(row.imageUrl),
    liveUrl: optional(row.liveUrl),
    codeSnippet: optional(row.codeSnippet),
    writingExcerpt: optional(row.writingExcerpt),
    description: row.description,
    pinnedQuestion: row.pinnedQuestion,
    taggedReviewerIds: nonEmpty(row.taggedReviewerIds),
    createdAt: iso(row.createdAt),
    updates: updates.map(toProjectUpdate),
  };
}

export function toFeedbackReport(row: FeedbackReportRow): FeedbackReport {
  return {
    reporterId: row.reporterId,
    reason: row.reason,
    createdAt: iso(row.createdAt),
  };
}

/** `reports` must already be oldest first. */
export function toFeedback(row: FeedbackRow, reports: FeedbackReportRow[]): Feedback {
  return {
    id: row.id,
    projectId: row.projectId,
    reviewerId: row.reviewerId,
    craft: row.craft,
    body: row.body,
    nextStep: optional(row.nextStep),
    pin: row.pinX !== null && row.pinY !== null ? { x: row.pinX, y: row.pinY } : undefined,
    mentionedUserIds: nonEmpty(row.mentionedUserIds),
    mark: row.mark,
    markedAt: optionalDate(row.markedAt),
    hidden: row.hidden,
    reports: reports.map(toFeedbackReport),
    checkedByTeam: row.checkedByTeam ? true : undefined,
    createdAt: iso(row.createdAt),
  };
}

export function toNotification(row: NotificationRow): Notification {
  return {
    id: row.id,
    recipientId: row.recipientId,
    actorId: row.actorId,
    // Phase 3 adds feedback_received / feedback_marked to NotificationType.
    type: row.type as Notification['type'],
    projectId: row.projectId,
    feedbackId: optional(row.feedbackId),
    message: row.message,
    read: row.read,
    createdAt: iso(row.createdAt),
  };
}

// ------------------------------------------------------------------ API → rows

export function userToRow(u: User): typeof users.$inferInsert {
  return {
    id: u.id,
    name: u.name,
    email: u.email ?? null,
    emailNotifications: u.emailNotifications ?? true,
    unlockedAchievementIds: u.unlockedAchievementIds ?? [],
    role: u.role,
    bio: u.bio,
    primaryCraft: u.primaryCraft as Craft,
    avatarInitials: u.avatarInitials,
    avatarBg: u.avatarBg,
    avatarText: u.avatarText,
    joinedAt: toDate(u.joinedAt),
  };
}

export function projectToRow(p: Project): typeof projects.$inferInsert {
  return {
    id: p.id,
    authorId: p.authorId,
    title: p.title,
    craft: p.craft,
    imageUrl: p.imageUrl ?? null,
    liveUrl: p.liveUrl ?? null,
    codeSnippet: p.codeSnippet ?? null,
    writingExcerpt: p.writingExcerpt ?? null,
    description: p.description,
    pinnedQuestion: p.pinnedQuestion,
    taggedReviewerIds: p.taggedReviewerIds ?? [],
    createdAt: toDate(p.createdAt),
  };
}

export function projectUpdateToRow(
  projectId: string,
  u: ProjectUpdate
): typeof projectUpdates.$inferInsert {
  return {
    id: u.id,
    projectId,
    imageUrl: u.imageUrl ?? null,
    note: u.note,
    linkedFeedbackId: u.linkedFeedbackId ?? null,
    createdAt: toDate(u.createdAt),
  };
}

export function feedbackToRow(
  f: Feedback,
  options: { checkedByTeam?: boolean } = {}
): typeof feedback.$inferInsert {
  return {
    id: f.id,
    projectId: f.projectId,
    reviewerId: f.reviewerId,
    craft: f.craft,
    body: f.body,
    nextStep: f.nextStep ?? null,
    pinX: f.pin?.x ?? null,
    pinY: f.pin?.y ?? null,
    mentionedUserIds: f.mentionedUserIds ?? [],
    mark: f.mark,
    markedAt: f.markedAt ? toDate(f.markedAt) : null,
    hidden: f.hidden,
    checkedByTeam: options.checkedByTeam ?? f.checkedByTeam ?? false,
    createdAt: toDate(f.createdAt),
  };
}

export function feedbackReportToRow(
  feedbackId: string,
  r: FeedbackReport
): typeof feedbackReports.$inferInsert {
  return {
    feedbackId,
    reporterId: r.reporterId,
    reason: r.reason,
    createdAt: toDate(r.createdAt),
  };
}

export function notificationToRow(n: Notification): typeof notifications.$inferInsert {
  return {
    id: n.id,
    recipientId: n.recipientId,
    actorId: n.actorId,
    type: n.type,
    projectId: n.projectId,
    feedbackId: n.feedbackId ?? null,
    message: n.message,
    read: n.read,
    createdAt: toDate(n.createdAt),
  };
}
