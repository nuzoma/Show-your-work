import { toPublicUser } from '../db/mappers.js';
import { Feedback, FeedbackModel } from '../models/feedback.model.js';
import { NotificationModel } from '../models/notification.model.js';
import { ProjectModel } from '../models/project.model.js';
import { UserModel } from '../models/user.model.js';

/**
 * Who is asking for the state:
 *  - `signedIn`: a request with a valid token
 *  - `legacy`: no token, ALLOW_LEGACY_ACTOR_ID=true (the old frontend)
 *  - `anonymous`: no token, flag off
 */
export type StateViewer =
  | { kind: 'signedIn'; userId: string }
  | { kind: 'legacy' }
  | { kind: 'anonymous' };

/**
 * Full app snapshot the frontend loads on start. Deleted projects and
 * notifications about them are left out; feedback on them is kept, stripped. Users are in join order;
 * projects, feedback and notifications are newest first.
 *
 * Privacy:
 *  - signed in: only the viewer's own user keeps email/emailNotifications,
 *    and only the viewer's notifications are returned
 *  - legacy: unchanged from before (all fields, all notifications), so the
 *    old frontend keeps working until Phase 4
 *  - anonymous: no email/emailNotifications for anyone, no notifications
 */
/**
 * Feedback on a deleted project keeps what reputation needs (reviewer, craft,
 * mark, hidden, dates, the project's creator) and loses everything about the
 * project's content.
 */
function stripDeletedProjectFeedback(f: Feedback, projectAuthorId: string): Feedback {
  return {
    id: f.id,
    projectId: f.projectId,
    reviewerId: f.reviewerId,
    craft: f.craft,
    body: '',
    mark: f.mark,
    markedAt: f.markedAt,
    hidden: f.hidden,
    reports: [],
    checkedByTeam: f.checkedByTeam,
    projectDeleted: true,
    projectAuthorId,
    createdAt: f.createdAt,
  };
}

export async function getAppState(viewer: StateViewer) {
  const [users, projects, allFeedback, deletedAuthors, notifications] = await Promise.all([
    UserModel.all(),
    ProjectModel.all(),
    FeedbackModel.all(),
    ProjectModel.deletedAuthors(),
    viewer.kind === 'signedIn'
      ? NotificationModel.forRecipient(viewer.userId)
      : viewer.kind === 'legacy'
        ? NotificationModel.all()
        : Promise.resolve([]),
  ]);

  const visibleUsers =
    viewer.kind === 'legacy'
      ? users
      : users.map((u) =>
          viewer.kind === 'signedIn' && u.id === viewer.userId ? u : toPublicUser(u)
        );

  // Deleted projects aren't sent; their feedback is, stripped, so points stay.
  const feedback = allFeedback.map((f) => {
    const deletedAuthor = deletedAuthors.get(f.projectId);
    return deletedAuthor ? stripDeletedProjectFeedback(f, deletedAuthor) : f;
  });

  return { users: visibleUsers, projects, feedback, notifications };
}
