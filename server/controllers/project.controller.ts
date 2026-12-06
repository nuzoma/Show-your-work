import type { Request, Response } from 'express';
import {
  addProjectUpdate,
  AddUpdateInput,
  createProject,
  CreateProjectInput,
  tagReviewers,
  updateProjectDescription,
} from '../services/project.service';

export function postProject(req: Request, res: Response) {
  const project = createProject(req.body as CreateProjectInput);
  res.status(201).json({ project });
}

export function patchProject(req: Request, res: Response) {
  const { actorId, description } = req.body as {
    actorId?: string;
    description?: string;
  };
  const project = updateProjectDescription(req.params.id, actorId, description);
  res.json({ project });
}

export function postTagReviewers(req: Request, res: Response) {
  const { actorId, reviewerIds } = req.body as {
    actorId?: string;
    reviewerIds?: string[];
  };
  const project = tagReviewers(req.params.id, actorId, reviewerIds);
  res.json({ project });
}

export function postProjectUpdate(req: Request, res: Response) {
  const project = addProjectUpdate(req.params.id, req.body as AddUpdateInput);
  res.status(201).json({ project });
}
