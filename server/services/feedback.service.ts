import type { ReviewerAchievement, ReviewerSummary } from '../../src/types';
import {
  computeReviewerAchievements,
  computeReviewerSummary,
} from '../../src/utils/reputation';
import { db, Executor, Transaction } from '../db/client';
import {
  Feedback,
  FeedbackMark,
  FeedbackModel,
  FeedbackPin,
} from '../models/feedback.model';
import { Project, ProjectModel } from '../models/project.model';
import { User, UserModel } from '../models/user.model';
import { HttpError } from '../utils/HttpError';
import { createUniqueId } from '../utils/ids';
import { sendAchievementEmail } from './mail.service';
import { addNotification } from './notification.service';

/** How a mark is described in the reviewer's notification. */
const MARK_LABELS: Record<FeedbackMark, string> = {
  helpful: 'Was helpful',
  improved: 'Improved my work',
};

export interface CreateFeedbackInput {
  reviewerId?: string;
  body?: string;
  nextStep?: string;
  pin?: { x?: number; y?: number };
  mentionedUserIds?: string[];
}

/** The feedback and its project; 404 if either is missing or the project was deleted. */
async function findFeedbackOr404(
  id: string,
  exec: Executor = db
): Promise<{ fb: Feedback; project: Project }> {
  const fb = await FeedbackModel.findById(id, exec);
  const project = fb ? await ProjectModel.findById(fb.projectId, exec) : undefined;
  if (!fb || !project) {
    throw new HttpError(404, 'Feedback not found.');
  }
  return { fb, project };
}

/** Clamps a pin to 0–100% on both axes with one decimal place; undefined if invalid. */
function sanitizePin(pin: CreateFeedbackInput['pin']): FeedbackPin | undefined {
  if (
    pin &&
    typeof pin.x === 'number' &&
    typeof pin.y === 'number' &&
    !Number.isNaN(pin.x) &&
    !Number.isNaN(pin.y)
  ) {
    return {
      x: Math.min(100, Math.max(0, Number(pin.x.toFixed(1)))),
      y: Math.min(100, Math.max(0, Number(pin.y.toFixed(1)))),
    };
  }
  return undefined;
}

/**
 * Collects mentioned users from the explicit id list and from `@Full Name`
 * tokens in the body. Never includes the author of the comment.
 */
function detectMentions(
  users: User[],
  authorId: string,
  body: string,
  mentionedUserIds: unknown
): string[] {
  const bodyLower = body.toLowerCase();
  const detected = new Set<string>();
  const userIds = new Set(users.map((u) => u.id));

  if (Array.isArray(mentionedUserIds)) {
    for (const uid of mentionedUserIds) {
      if (typeof uid === 'string' && uid !== authorId && userIds.has(uid)) {
        detected.add(uid);
      }
    }
  }
  for (const u of users) {
    if (u.id === authorId) continue;
    if (bodyLower.includes(`@${u.name.toLowerCase()}`)) {
      detected.add(u.id);
    }
  }
  return Array.from(detected);
}

export async function createFeedback(
  projectId: string,
  input: CreateFeedbackInput
): Promise<Feedback> {
  const project = await ProjectModel.findById(projectId);
  if (!project) {
    throw new HttpError(404, 'Project not found.');
  }
  const reviewer = await UserModel.findById(input.reviewerId);
  if (!reviewer) {
    throw new HttpError(401, 'Please sign in to leave feedback.');
  }

  // The project author can reply, but only with a plain comment (no next step or pin).
  const isAuthorComment = reviewer.id === project.authorId;
  const cleanBody = (input.body || '').trim();
  const cleanNext = isAuthorComment ? '' : (input.nextStep || '').trim();
  if (!cleanBody && !cleanNext) {
    throw new HttpError(
      400,
      isAuthorComment
        ? 'Write a comment before posting.'
        : 'Write a quick observation before submitting.'
    );
  }

  const validPin = isAuthorComment ? undefined : sanitizePin(input.pin);
  const finalMentions = detectMentions(
    await UserModel.all(),
    reviewer.id,
    cleanBody,
    input.mentionedUserIds
  );
  const nowIso = new Date().toISOString();

  const newFeedback: Feedback = {
    id: createUniqueId('fb'),
    projectId: project.id,
    reviewerId: reviewer.id,
    craft: project.craft,
    body: cleanBody.slice(0, 1500),
    nextStep: cleanNext ? cleanNext.slice(0, 500) : undefined,
    pin: validPin,
    mentionedUserIds: finalMentions.length > 0 ? finalMentions : undefined,
    mark: null,
    hidden: false,
    reports: [],
    createdAt: nowIso,
  };

  return db.transaction(async (tx) => {
    const saved = await FeedbackModel.insert(newFeedback, tx);
    // Tell the creator someone else left feedback (never for their own comments).
    if (!isAuthorComment) {
      await addNotification(
        {
          recipientId: project.authorId,
          actorId: reviewer.id,
          type: 'feedback_received',
          projectId: project.id,
          feedbackId: saved.id,
          message: `${reviewer.name} left feedback on “${project.title}”.`,
          createdAt: nowIso,
        },
        tx
      );
    }
    for (const recipientId of finalMentions) {
      // A mentioned creator already gets feedback_received for this review.
      if (!isAuthorComment && recipientId === project.authorId) continue;
      await addNotification(
        {
          recipientId,
          actorId: reviewer.id,
          type: 'mention',
          projectId: project.id,
          feedbackId: saved.id,
          message: `${reviewer.name} mentioned you on “${project.title}”.`,
          createdAt: nowIso,
        },
        tx
      );
    }
    return saved;
  });
}

/**
 * The reviewer's reputation summary, loading only their own feedback and the
 * projects it belongs to (all computeReviewerSummary needs).
 */
async function loadReviewerSummary(reviewer: User, exec: Executor): Promise<ReviewerSummary> {
  const reviewerFeedback = await FeedbackModel.findByReviewer(reviewer.id, exec);
  const projectIds = Array.from(new Set(reviewerFeedback.map((f) => f.projectId)));
  // Deleted projects included: reviewers keep the points they earned on them.
  const reviewedProjects = await ProjectModel.findByIds(projectIds, exec, {
    includeDeleted: true,
  });
  return computeReviewerSummary(
    reviewer.id,
    reviewer.primaryCraft,
    reviewedProjects,
    reviewerFeedback
  );
}

interface AchievementEmail {
  recipient: User;
  achievement: ReviewerAchievement;
  summary: ReviewerSummary;
  projectTitle: string;
}

/**
 * Records newly unlocked achievements on the reviewer and notifies them.
 * Returns the unlocked titles and the emails to send once the transaction commits.
 */
async function awardNewAchievements(
  tx: Transaction,
  reviewer: User,
  project: Project,
  fb: Feedback,
  actor: User | undefined
): Promise<{ titles: string[]; emails: AchievementEmail[] }> {
  const previouslyUnlocked = new Set(reviewer.unlockedAchievementIds ?? []);
  const nextSummary = await loadReviewerSummary(reviewer, tx);
  const newlyUnlocked = computeReviewerAchievements(nextSummary).filter(
    (a) => a.unlocked && !previouslyUnlocked.has(a.id)
  );
  if (newlyUnlocked.length === 0) return { titles: [], emails: [] };

  const updatedReviewer = await UserModel.update(
    reviewer.id,
    {
      unlockedAchievementIds: Array.from(
        new Set([...previouslyUnlocked, ...newlyUnlocked.map((a) => a.id)])
      ),
    },
    tx
  );
  const nowIso = new Date().toISOString();

  const titles: string[] = [];
  const emails: AchievementEmail[] = [];
  for (const ach of newlyUnlocked) {
    titles.push(ach.title);
    await addNotification(
      {
        recipientId: reviewer.id,
        actorId: project.authorId,
        type: 'achievement',
        projectId: project.id,
        feedbackId: fb.id,
        message: `Achievement unlocked: “${ach.title}” — ${
          actor?.name || 'A creator'
        } marked your review on “${project.title}”.`,
        createdAt: nowIso,
      },
      tx
    );
    emails.push({
      recipient: updatedReviewer,
      achievement: ach,
      summary: nextSummary,
      projectTitle: project.title,
    });
  }
  return { titles, emails };
}

/**
 * The project creator marks a review as helpful/improved (or clears the mark).
 * This is what earns reviewers reputation and can unlock achievements.
 * Achievement emails are sent after the transaction commits, before responding.
 */
export async function markFeedback(
  id: string,
  actorId: string | undefined,
  mark: FeedbackMark | null | undefined
): Promise<{ feedback: Feedback; unlockedAchievements: string[] }> {
  if (mark !== 'helpful' && mark !== 'improved' && mark !== null) {
    throw new HttpError(400, 'Mark must be helpful, improved, or null.');
  }

  const result = await db.transaction(async (tx) => {
    const { fb, project } = await findFeedbackOr404(id, tx);
    if (project.authorId !== actorId) {
      throw new HttpError(403, 'Only the project creator can mark feedback.');
    }
    if (fb.reviewerId === actorId) {
      throw new HttpError(400, 'Creators cannot mark their own comments.');
    }

    // Lock the reviewer row so concurrent marks can't both award the same achievement.
    const reviewer = await UserModel.findById(fb.reviewerId, tx, { forUpdate: true });
    const updated = await FeedbackModel.setMark(fb.id, mark, tx);

    if (mark === null || !reviewer) {
      return { feedback: updated, titles: [] as string[], emails: [] as AchievementEmail[] };
    }

    const actor = await UserModel.findById(actorId, tx);
    // Tell the reviewer their feedback was marked, unless the mark didn't change.
    if (mark !== fb.mark) {
      await addNotification(
        {
          recipientId: reviewer.id,
          actorId: project.authorId,
          type: 'feedback_marked',
          projectId: project.id,
          feedbackId: fb.id,
          message: `${actor?.name || 'A creator'} marked your feedback on “${project.title}”: ${MARK_LABELS[mark]}`,
          createdAt: new Date().toISOString(),
        },
        tx
      );
    }

    const { titles, emails } = await awardNewAchievements(tx, reviewer, project, updated, actor);
    return { feedback: updated, titles, emails };
  });

  for (const email of result.emails) {
    await sendAchievementEmail(email);
  }

  return { feedback: result.feedback, unlockedAchievements: result.titles };
}

export async function setFeedbackHidden(
  id: string,
  actorId: string | undefined,
  hidden: boolean | undefined
): Promise<Feedback> {
  const { project } = await findFeedbackOr404(id);
  if (project.authorId !== actorId) {
    throw new HttpError(403, 'Only the project creator can hide comments.');
  }

  return FeedbackModel.setHidden(id, Boolean(hidden));
}

/** Any signed-in user can report a comment once; repeat reports are ignored. */
export async function reportFeedback(
  id: string,
  reporterId: string | undefined,
  reason: string | undefined
): Promise<Feedback> {
  const { fb } = await findFeedbackOr404(id);
  if (!reporterId || !(await UserModel.exists(reporterId))) {
    throw new HttpError(401, 'Please sign in to report a comment.');
  }

  if (fb.reports.some((r) => r.reporterId === reporterId)) {
    return fb;
  }
  return FeedbackModel.addReport(id, {
    reporterId,
    reason: (reason || 'Low-effort or off-topic').trim().slice(0, 200),
    createdAt: new Date().toISOString(),
  });
}
