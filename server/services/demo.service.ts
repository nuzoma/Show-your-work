import { createDemoProjectsForUser } from '../db/seed';
import { ensureStore, saveStore } from '../db/store';
import { FeedbackModel } from '../models/feedback.model';
import { ProjectModel } from '../models/project.model';
import { UserModel } from '../models/user.model';
import { HttpError } from '../utils/HttpError';

/** Adds sample projects (with sample feedback) owned by the given user. */
export function seedDemoForUser(userId: string | undefined) {
  const store = ensureStore();
  const user = UserModel.findById(store, userId);
  if (!user) {
    throw new HttpError(401, 'Please sign in first.');
  }

  const { projects, feedback } = createDemoProjectsForUser(user, UserModel.all(store));
  ProjectModel.prepend(store, ...projects);
  FeedbackModel.prepend(store, ...feedback);
  saveStore(store);
  return { projects, feedback };
}
