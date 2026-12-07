import { FeedbackModel } from '../models/feedback.model';
import { NotificationModel } from '../models/notification.model';
import { ProjectModel } from '../models/project.model';
import { UserModel } from '../models/user.model';

/**
 * Full app snapshot the frontend loads on start. Users are in join order;
 * projects, feedback and notifications are newest first.
 */
export async function getAppState() {
  const [users, projects, feedback, notifications] = await Promise.all([
    UserModel.all(),
    ProjectModel.all(),
    FeedbackModel.all(),
    NotificationModel.all(),
  ]);
  return { users, projects, feedback, notifications };
}
