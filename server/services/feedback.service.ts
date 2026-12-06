import {
  computeReviewerAchievements,
  computeReviewerSummary,
} from '../../src/utils/reputation';
import { ensureStore, saveStore, StoreData } from '../db/store';
import {
  Feedback,
  FeedbackMark,
  FeedbackModel,
  FeedbackPin,
} from '../models/feedback.model';
import { Project, ProjectModel } from '../models/project.model';
import { User, UserModel } from '../models/user.model';
import { HttpError } from '../utils/HttpError';
import { createId } from '../utils/ids';
import { sendAchievementEmail } from './mail.service';
import { addNotification } from './notification.service';

export interface CreateFeedbackInput {
  reviewerId?: string;
  body?: string;
  nextStep?: string;
  pin?: { x?: number; y?: number };
  mentionedUserIds?: string[];
}

function findFeedbackOr404(store: StoreData, id: string): Feedback {
  const fb = FeedbackModel.findById(store, id);
  if (!fb) {
    throw new HttpError(404, 'Feedback not found.');
  }
  return fb;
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
  store: StoreData,
  authorId: string,
  body: string,
  mentionedUserIds: unknown
): string[] {
  const users = UserModel.all(store);
  const bodyLower = body.toLowerCase();
  const detected = new Set<string>();
  const userMap = new Map(users.map((u) => [u.id, u]));

  if (Array.isArray(mentionedUserIds)) {
    for (const uid of mentionedUserIds) {
      if (typeof uid === 'string' && uid !== authorId && userMap.has(uid)) {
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

export function createFeedback(projectId: string, input: CreateFeedbackInput): Feedback {
  const store = ensureStore();
  const project = ProjectModel.findById(store, projectId);
  if (!project) {
    throw new HttpError(404, 'Project not found.');
  }
  const reviewer = UserModel.findById(store, input.reviewerId);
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
  const finalMentions = detectMentions(store, reviewer.id, cleanBody, input.mentionedUserIds);
  const nowIso = new Date().toISOString();

  const newFeedback: Feedback = {
    id: createId('fb'),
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

  FeedbackModel.prepend(store, newFeedback);

  for (const recipientId of finalMentions) {
    addNotification(store, {
      recipientId,
      actorId: reviewer.id,
      type: 'mention',
      projectId: project.id,
      feedbackId: newFeedback.id,
      message: `${reviewer.name} mentioned you on “${project.title}”.`,
      createdAt: nowIso,
    });
  }

  saveStore(store);
  return newFeedback;
}

/** Achievement ids the reviewer already had before the current change. */
function getPreviouslyUnlocked(store: StoreData, reviewer: User): Set<string> {
  if (Array.isArray(reviewer.unlockedAchievementIds)) {
    return new Set(reviewer.unlockedAchievementIds);
  }
  // Older users have no stored list: work it out from their current marks.
  const prevSummary = computeReviewerSummary(
    reviewer.id,
    reviewer.primaryCraft,
    store.projects,
    store.feedback
  );
  return new Set(
    computeReviewerAchievements(prevSummary)
      .filter((a) => a.unlocked)
      .map((a) => a.id)
  );
}

/**
 * Records newly unlocked achievements on the reviewer, notifies them and
 * emails them. Returns the titles of the achievements unlocked.
 */
async function awardNewAchievements(
  store: StoreData,
  reviewer: User,
  previouslyUnlocked: Set<string>,
  project: Project,
  fb: Feedback,
  actorId: string | undefined
): Promise<string[]> {
  const nextSummary = computeReviewerSummary(
    reviewer.id,
    reviewer.primaryCraft,
    store.projects,
    store.feedback
  );
  const newlyUnlocked = computeReviewerAchievements(nextSummary).filter(
    (a) => a.unlocked && !previouslyUnlocked.has(a.id)
  );
  if (newlyUnlocked.length === 0) return [];

  reviewer.unlockedAchievementIds = Array.from(
    new Set([...previouslyUnlocked, ...newlyUnlocked.map((a) => a.id)])
  );
  const actor = UserModel.findById(store, actorId);
  const nowIso = new Date().toISOString();
  const unlockedTitles: string[] = [];

  for (const ach of newlyUnlocked) {
    unlockedTitles.push(ach.title);
    addNotification(store, {
      recipientId: reviewer.id,
      actorId: project.authorId,
      type: 'achievement',
      projectId: project.id,
      feedbackId: fb.id,
      message: `Achievement unlocked: “${ach.title}” — ${
        actor?.name || 'A creator'
      } marked your review on “${project.title}”.`,
      createdAt: nowIso,
    });

    await sendAchievementEmail({
      recipient: reviewer,
      achievement: ach,
      summary: nextSummary,
      projectTitle: project.title,
    });
  }
  return unlockedTitles;
}

/**
 * The project creator marks a review as helpful/improved (or clears the mark).
 * This is what earns reviewers reputation and can unlock achievements.
 */
export async function markFeedback(
  id: string,
  actorId: string | undefined,
  mark: FeedbackMark | null | undefined
): Promise<{ feedback: Feedback; unlockedAchievements: string[] }> {
  if (mark !== 'helpful' && mark !== 'improved' && mark !== null) {
    throw new HttpError(400, 'Mark must be helpful, improved, or null.');
  }

  const store = ensureStore();
  const fb = findFeedbackOr404(store, id);
  const project = ProjectModel.findById(store, fb.projectId);
  if (!project || project.authorId !== actorId) {
    throw new HttpError(403, 'Only the project creator can mark feedback.');
  }
  if (fb.reviewerId === actorId) {
    throw new HttpError(400, 'Creators cannot mark their own comments.');
  }

  const reviewer = UserModel.findById(store, fb.reviewerId);
  // Capture baseline unlocked achievements before applying the new mark
  const previouslyUnlocked = reviewer ? getPreviouslyUnlocked(store, reviewer) : null;

  if (mark === null) {
    fb.mark = null;
    delete fb.markedAt;
  } else {
    fb.mark = mark;
    fb.markedAt = new Date().toISOString();
  }

  let unlockedAchievements: string[] = [];
  if (mark !== null && reviewer && previouslyUnlocked) {
    unlockedAchievements = await awardNewAchievements(
      store,
      reviewer,
      previouslyUnlocked,
      project,
      fb,
      actorId
    );
  }

  saveStore(store);
  return { feedback: fb, unlockedAchievements };
}

export function setFeedbackHidden(
  id: string,
  actorId: string | undefined,
  hidden: boolean | undefined
): Feedback {
  const store = ensureStore();
  const fb = findFeedbackOr404(store, id);
  const project = ProjectModel.findById(store, fb.projectId);
  if (!project || project.authorId !== actorId) {
    throw new HttpError(403, 'Only the project creator can hide comments.');
  }

  fb.hidden = Boolean(hidden);
  saveStore(store);
  return fb;
}

/** Any signed-in user can report a comment once; repeat reports are ignored. */
export function reportFeedback(
  id: string,
  reporterId: string | undefined,
  reason: string | undefined
): Feedback {
  const store = ensureStore();
  const fb = findFeedbackOr404(store, id);
  if (!reporterId || !UserModel.exists(store, reporterId)) {
    throw new HttpError(401, 'Please sign in to report a comment.');
  }

  const alreadyReported = fb.reports.some((r) => r.reporterId === reporterId);
  if (!alreadyReported) {
    fb.reports.push({
      reporterId,
      reason: (reason || 'Low-effort or off-topic').trim().slice(0, 200),
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
  }
  return fb;
}
