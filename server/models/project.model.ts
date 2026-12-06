import type { Project } from '../../src/types';
import type { StoreData } from '../db/store';

export type { Project, ProjectUpdate } from '../../src/types';

/** Data access for the `projects` collection of the store (newest first). */
export const ProjectModel = {
  all(store: StoreData): Project[] {
    return store.projects;
  },

  findById(store: StoreData, id: string | undefined): Project | undefined {
    return store.projects.find((p) => p.id === id);
  },

  /** Adds projects to the front of the list. */
  prepend(store: StoreData, ...projects: Project[]): void {
    store.projects.unshift(...projects);
  },
};
