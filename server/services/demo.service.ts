import { db } from '../db/client';
import { createDemoProjectsForUser } from '../db/seed';
import { FeedbackModel } from '../models/feedback.model';
import { ProjectModel } from '../models/project.model';
import { UserModel } from '../models/user.model';
import { HttpError } from '../utils/HttpError';

/** Adds sample projects (with sample feedback) owned by the given user. */
export async function seedDemoForUser(userId: string | undefined) {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new HttpError(401, 'Please sign in first.');
  }

  const { projects, feedback } = createDemoProjectsForUser(user, await UserModel.all());
  await db.transaction(async (tx) => {
    await ProjectModel.insertMany(projects, tx);
    await FeedbackModel.insertMany(feedback, tx);
  });
  return { projects, feedback };
}
