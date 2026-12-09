import type { Request, Response } from 'express';
import { actorIdFrom } from '../middleware/auth.js';
import {
  addProjectUpdate,
  AddUpdateInput,
  createProject,
  CreateProjectInput,
  deleteProject,
  tagReviewers,
  updateProjectDescription,
} from '../services/project.service.js';

export async function postProject(req: Request, res: Response) {
  const body = req.body as CreateProjectInput;
  const project = await createProject({ ...body, authorId: actorIdFrom(req, body.authorId) });
  res.status(201).json({ project });
}

export async function patchProject(req: Request, res: Response) {
  const { actorId, description } = req.body as {
    actorId?: string;
    description?: string;
  };
  const project = await updateProjectDescription(
    req.params.id,
    actorIdFrom(req, actorId),
    description
  );
  res.json({ project });
}

/** Creator only; the project is soft-deleted. */
export async function deleteProjectById(req: Request, res: Response) {
  const { actorId } = (req.body ?? {}) as { actorId?: string };
  await deleteProject(req.params.id, actorIdFrom(req, actorId));
  res.json({ ok: true });
}

export async function postTagReviewers(req: Request, res: Response) {
  const { actorId, reviewerIds } = req.body as {
    actorId?: string;
    reviewerIds?: string[];
  };
  const project = await tagReviewers(req.params.id, actorIdFrom(req, actorId), reviewerIds);
  res.json({ project });
}

export async function postProjectUpdate(req: Request, res: Response) {
  const body = req.body as AddUpdateInput;
  const project = await addProjectUpdate(req.params.id, {
    ...body,
    authorId: actorIdFrom(req, body.authorId),
  });
  res.status(201).json({ project });
}
