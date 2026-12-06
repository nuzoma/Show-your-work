import { Craft } from '../../src/types';
import { ensureStore, saveStore, StoreData } from '../db/store';
import { Project, ProjectModel, ProjectUpdate } from '../models/project.model';
import { User, UserModel } from '../models/user.model';
import { HttpError } from '../utils/HttpError';
import { createId } from '../utils/ids';
import { isCraft, optionalText, sanitizeReviewerIds } from '../utils/validation';
import { addNotification } from './notification.service';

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

function findProjectOr404(store: StoreData, id: string): Project {
  const project = ProjectModel.findById(store, id);
  if (!project) {
    throw new HttpError(404, 'Project not found.');
  }
  return project;
}

/** Sends a "tagged you to review" notification to each recipient. */
function notifyTaggedReviewers(
  store: StoreData,
  actor: User,
  project: Project,
  recipientIds: string[],
  createdAt: string
) {
  for (const recipientId of recipientIds) {
    addNotification(store, {
      recipientId,
      actorId: actor.id,
      type: 'tagged',
      projectId: project.id,
      message: `${actor.name} tagged you to review “${project.title}”.`,
      createdAt,
    });
  }
}

export function createProject(input: CreateProjectInput): Project {
  const store = ensureStore();
  const author = UserModel.findById(store, input.authorId);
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
    UserModel.idSet(store)
  );

  const nowIso = new Date().toISOString();
  const newProject: Project = {
    id: createId('proj'),
    authorId: author.id,
    title: title.trim().slice(0, 100),
    craft,
    imageUrl: optionalText(input.imageUrl),
    liveUrl: optionalText(input.liveUrl),
    codeSnippet: optionalText(input.codeSnippet, 4000),
    writingExcerpt: optionalText(input.writingExcerpt, 4000),
    description: description.trim().slice(0, 1200),
    pinnedQuestion: pinnedQuestion.trim().slice(0, 280),
    taggedReviewerIds: validTagged.length > 0 ? validTagged : undefined,
    createdAt: nowIso,
    updates: [],
  };

  ProjectModel.prepend(store, newProject);
  notifyTaggedReviewers(store, author, newProject, validTagged, nowIso);

  saveStore(store);
  return newProject;
}

export function updateProjectDescription(
  id: string,
  actorId: string | undefined,
  description: string | undefined
): Project {
  const store = ensureStore();
  const project = findProjectOr404(store, id);
  if (project.authorId !== actorId) {
    throw new HttpError(403, 'Only the project creator can edit this description.');
  }
  if (!description || !description.trim()) {
    throw new HttpError(400, 'Description cannot be empty.');
  }

  project.description = description.trim().slice(0, 1200);
  saveStore(store);
  return project;
}

/** Replaces the tagged reviewer list; only newly added reviewers are notified. */
export function tagReviewers(
  id: string,
  actorId: string | undefined,
  reviewerIds: string[] | undefined
): Project {
  const store = ensureStore();
  const project = findProjectOr404(store, id);
  const actor = UserModel.findById(store, actorId);
  if (!actor || project.authorId !== actor.id) {
    throw new HttpError(403, 'Only the project creator can tag reviewers.');
  }

  const nextTagged = sanitizeReviewerIds(reviewerIds, actor.id, UserModel.idSet(store));
  const prevSet = new Set(project.taggedReviewerIds || []);
  const newlyAdded = nextTagged.filter((uid) => !prevSet.has(uid));

  project.taggedReviewerIds = nextTagged.length > 0 ? nextTagged : undefined;
  notifyTaggedReviewers(store, actor, project, newlyAdded, new Date().toISOString());

  saveStore(store);
  return project;
}

/** Adds a revision note to a project's update history (newest first). */
export function addProjectUpdate(id: string, input: AddUpdateInput): Project {
  const store = ensureStore();
  const project = findProjectOr404(store, id);
  if (project.authorId !== input.authorId) {
    throw new HttpError(403, 'Only the project creator can post an update.');
  }
  const note = input.note;
  if (!note?.trim()) {
    throw new HttpError(400, 'Update note is required.');
  }

  const update: ProjectUpdate = {
    id: createId('upd'),
    imageUrl: input.imageUrl?.trim() || project.imageUrl,
    note: note.trim().slice(0, 600),
    linkedFeedbackId: input.linkedFeedbackId || undefined,
    createdAt: new Date().toISOString(),
  };

  project.updates = [update, ...(project.updates || [])];
  saveStore(store);
  return project;
}
