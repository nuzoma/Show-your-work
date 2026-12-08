import { db } from '../db/client';
import { createDemoProjectsForUser } from '../db/seed';
import { FeedbackModel } from '../models/feedback.model';
import { ProjectModel } from '../models/project.model';
import { UserModel } from '../models/user.model';
import { HttpError } from '../utils/HttpError';

/**
 * Adds sample projects (with sample feedback) owned by the given user.
 * Like the initial seed, the projects are marked is_seeded and the feedback
 * checked_by_team, so neither counts in /api/stats.
 */
export async function seedDemoForUser(userId: string | undefined) {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new HttpError(401, 'Please sign in first.');
  }

  const demo = createDemoProjectsForUser(user, await UserModel.all());
  // Demo feedback is seeded data: shown as "Checked by team" and left out of stats.
  const feedback = demo.feedback.map((f) => ({ ...f, checkedByTeam: true }));
  await db.transaction(async (tx) => {
    await ProjectModel.insertMany(demo.projects, tx, { isSeeded: true });
    await FeedbackModel.insertMany(feedback, tx, { checkedByTeam: true });
  });
  return { projects: demo.projects, feedback };
}
