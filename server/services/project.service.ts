import { Craft } from '../../src/types.js';
import { db, Executor } from '../db/client.js';
import { FeedbackModel } from '../models/feedback.model.js';
import { Project, ProjectModel, ProjectUpdate } from '../models/project.model.js';
import { User, UserModel } from '../models/user.model.js';
import { HttpError } from '../utils/HttpError.js';
import { createUniqueId } from '../utils/ids.js';
import { cleanImageUrl, isCraft, optionalText, sanitizeReviewerIds } from '../utils/validation.js';
import { addNotification } from './notification.service.js';

export interface CreateProjectInput {
  authorId?: string;
  title?: string;
  craft?: Craft;
  imageUrl?: string;
  liveUrl?: string;
  codeSnippet?: string;
  writingExcerpt?: string;
  description?: string;
  pinnedQuestion?: string;
  taggedReviewerIds?: string[];
}

export interface AddUpdateInput {
  authorId?: string;
  imageUrl?: string;
  note?: string;
  linkedFeedbackId?: string;
}

async function findProjectOr404(id: string, exec: Executor = db): Promise<Project> {
  const project = await ProjectModel.findById(id, exec);
  if (!project) {
    throw new HttpError(404, 'Project not found.');
  }
  return project;
}

/** Sends a "tagged you to review" notification to each recipient. */
async function notifyTaggedReviewers(
  exec: Executor,
  actor: User,
  project: Pick<Project, 'id' | 'title'>,
  recipientIds: string[],
  createdAt: string
) {
  for (const recipientId of recipientIds) {
    await addNotification(
      {
        recipientId,
        actorId: actor.id,
        type: 'tagged',
        projectId: project.id,
        message: `${actor.name} tagged you to review “${project.title}”.`,
        createdAt,
      },
      exec
    );
  }
}

export async function createProject(input: CreateProjectInput): Promise<Project> {
  const author = await UserModel.findById(input.authorId);
  if (!author) {
    throw new HttpError(401, 'Please sign in before posting a project.');
  }

  const { title, craft, description, pinnedQuestion } = input;
  if (!title?.trim() || !pinnedQuestion?.trim() || !description?.trim()) {
    throw new HttpError(400, 'Title, context, and a specific question are required.');
  }
  if (!isCraft(craft)) {
    throw new HttpError(400, 'Invalid craft category.');
  }

  const validTagged = sanitizeReviewerIds(
    input.taggedReviewerIds,
    author.id,
    await UserModel.idSet()
  );

  const nowIso = new Date().toISOString();
  const newProject: Project = {
    id: createUniqueId('proj'),
    authorId: author.id,
    title: title.trim().slice(0, 100),
    craft,
    imageUrl: cleanImageUrl(input.imageUrl),
    liveUrl: optionalText(input.liveUrl),
    codeSnippet: optionalText(input.codeSnippet, 4000),
    writingExcerpt: optionalText(input.writingExcerpt, 4000),
    description: description.trim().slice(0, 1200),
    pinnedQuestion: pinnedQuestion.trim().slice(0, 280),
    taggedReviewerIds: validTagged.length > 0 ? validTagged : undefined,
    createdAt: nowIso,
    updates: [],
  };

  return db.transaction(async (tx) => {
    const saved = await ProjectModel.insert(newProject, tx);
    await notifyTaggedReviewers(tx, author, saved, validTagged, nowIso);
    return saved;
  });
}

export async function updateProjectDescription(
  id: string,
  actorId: string | undefined,
  description: string | undefined
): Promise<Project> {
  const project = await findProjectOr404(id);
  if (project.authorId !== actorId) {
    throw new HttpError(403, 'Only the project creator can edit this description.');
  }
  if (!description || !description.trim()) {
    throw new HttpError(400, 'Description cannot be empty.');
  }

  return ProjectModel.updateDescription(id, description.trim().slice(0, 1200));
}

/** Replaces the tagged reviewer list; only newly added reviewers are notified. */
export async function tagReviewers(
  id: string,
  actorId: string | undefined,
  reviewerIds: string[] | undefined
): Promise<Project> {
  return db.transaction(async (tx) => {
    const project = await findProjectOr404(id, tx);
    const actor = await UserModel.findById(actorId, tx);
    if (!actor || project.authorId !== actor.id) {
      throw new HttpError(403, 'Only the project creator can tag reviewers.');
    }

    const nextTagged = sanitizeReviewerIds(reviewerIds, actor.id, await UserModel.idSet(tx));
    const prevSet = new Set(project.taggedReviewerIds || []);
    const newlyAdded = nextTagged.filter((uid) => !prevSet.has(uid));

    const saved = await ProjectModel.setTaggedReviewers(id, nextTagged, tx);
    await notifyTaggedReviewers(tx, actor, saved, newlyAdded, new Date().toISOString());
    return saved;
  });
}

/**
 * Soft-deletes the project (creator only). It disappears everywhere; feedback
 * on it stays so reviewers keep their points. Deleting twice is a 404.
 */
export async function deleteProject(id: string, actorId: string | undefined): Promise<void> {
  const project = await findProjectOr404(id);
  if (project.authorId !== actorId) {
    throw new HttpError(403, 'Only the project creator can delete this project.');
  }
  // Guarded on deleted_at, so a concurrent second delete still gets a 404.
  if (!(await ProjectModel.softDelete(id))) {
    throw new HttpError(404, 'Project not found.');
  }
}

/** Adds a revision note to a project's update history (newest first). */
export async function addProjectUpdate(id: string, input: AddUpdateInput): Promise<Project> {
  const project = await findProjectOr404(id);
  if (project.authorId !== input.authorId) {
    throw new HttpError(403, 'Only the project creator can post an update.');
  }
  const note = input.note;
  if (!note?.trim()) {
    throw new HttpError(400, 'Update note is required.');
  }

  const linkedFeedbackId = input.linkedFeedbackId || undefined;
  // The link is a foreign key now, so it must point at this project's feedback.
  if (linkedFeedbackId && !(await FeedbackModel.existsOnProject(linkedFeedbackId, id))) {
    throw new HttpError(400, 'Linked feedback was not found on this project.');
  }

  const update: ProjectUpdate = {
    id: createUniqueId('upd'),
    imageUrl: cleanImageUrl(input.imageUrl) || project.imageUrl,
    note: note.trim().slice(0, 600),
    linkedFeedbackId,
    createdAt: new Date().toISOString(),
  };

  return ProjectModel.addUpdate(id, update);
}
