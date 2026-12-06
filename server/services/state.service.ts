import { ensureStore } from '../db/store';
import { FeedbackModel } from '../models/feedback.model';
import { NotificationModel } from '../models/notification.model';
import { ProjectModel } from '../models/project.model';
import { UserModel } from '../models/user.model';

function newestFirst<T extends { createdAt: string }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

/** Full app snapshot the frontend loads on start. */
export function getAppState() {
  const store = ensureStore();
  return {
    users: UserModel.all(store),
    projects: newestFirst(ProjectModel.all(store)),
    feedback: newestFirst(FeedbackModel.all(store)),
    notifications: newestFirst(NotificationModel.all(store)),
  };
}
