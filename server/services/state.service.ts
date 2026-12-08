import { toPublicUser } from '../db/mappers';
import { FeedbackModel } from '../models/feedback.model';
import { NotificationModel } from '../models/notification.model';
import { ProjectModel } from '../models/project.model';
import { UserModel } from '../models/user.model';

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
 * Full app snapshot the frontend loads on start. Users are in join order;
 * projects, feedback and notifications are newest first.
 *
 * Privacy:
 *  - signed in: only the viewer's own user keeps email/emailNotifications,
 *    and only the viewer's notifications are returned
 *  - legacy: unchanged from before (all fields, all notifications), so the
 *    old frontend keeps working until Phase 4
 *  - anonymous: no email/emailNotifications for anyone, no notifications
 */
export async function getAppState(viewer: StateViewer) {
  const [users, projects, feedback, notifications] = await Promise.all([
    UserModel.all(),
    ProjectModel.all(),
    FeedbackModel.all(),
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

  return { users: visibleUsers, projects, feedback, notifications };
}
