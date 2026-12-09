import { and, asc, desc, eq, inArray, isNotNull, isNull, SQL } from 'drizzle-orm';
import type { Project, ProjectUpdate } from '../../src/types.js';
import { db, Executor } from '../db/client.js';
import { projectToRow, projectUpdateToRow, toProject } from '../db/mappers.js';
import { ProjectRow, projects, ProjectUpdateRow, projectUpdates } from '../db/schema.js';

export type { Project, ProjectUpdate } from '../../src/types.js';

/** Loads each project's updates (newest first) and builds API projects. */
async function withUpdates(rows: ProjectRow[], exec: Executor): Promise<Project[]> {
  if (rows.length === 0) return [];
  const updateRows = await exec
    .select()
    .from(projectUpdates)
    .where(
      inArray(
        projectUpdates.projectId,
        rows.map((r) => r.id)
      )
    )
    .orderBy(desc(projectUpdates.createdAt), asc(projectUpdates.id));

  const byProject = new Map<string, ProjectUpdateRow[]>();
  for (const u of updateRows) {
    const list = byProject.get(u.projectId) ?? [];
    list.push(u);
    byProject.set(u.projectId, list);
  }
  return rows.map((r) => toProject(r, byProject.get(r.id) ?? []));
}

interface LookupOptions {
  /**
   * Also return soft-deleted projects. Only for reputation, which still counts
   * marks on deleted projects; never for anything shown or acted on.
   */
  includeDeleted?: boolean;
}

/** `where` with the "not deleted" filter added unless deleted projects are wanted. */
function liveOnly(where: SQL | undefined, options: LookupOptions): SQL | undefined {
  if (options.includeDeleted) return where;
  return where ? and(where, isNull(projects.deletedAt)) : isNull(projects.deletedAt);
}

/**
 * Data access for `projects` and their `project_updates`. Lists are newest first.
 * Soft-deleted projects (deleted_at set) are left out of every lookup.
 */
export const ProjectModel = {
  async all(exec: Executor = db, options: LookupOptions = {}): Promise<Project[]> {
    const rows = await exec
      .select()
      .from(projects)
      .where(liveOnly(undefined, options))
      .orderBy(desc(projects.createdAt), asc(projects.id));
    return withUpdates(rows, exec);
  },

  async findById(id: string | undefined, exec: Executor = db): Promise<Project | undefined> {
    if (!id) return undefined;
    const rows = await exec
      .select()
      .from(projects)
      .where(liveOnly(eq(projects.id, id), {}))
      .limit(1);
    const [project] = await withUpdates(rows, exec);
    return project;
  },

  async findByIds(
    ids: string[],
    exec: Executor = db,
    options: LookupOptions = {}
  ): Promise<Project[]> {
    if (ids.length === 0) return [];
    const rows = await exec
      .select()
      .from(projects)
      .where(liveOnly(inArray(projects.id, ids), options))
      .orderBy(desc(projects.createdAt), asc(projects.id));
    return withUpdates(rows, exec);
  },

  /** Each deleted project's id and author (reputation still needs the author). */
  async deletedAuthors(exec: Executor = db): Promise<Map<string, string>> {
    const rows = await exec
      .select({ id: projects.id, authorId: projects.authorId })
      .from(projects)
      .where(isNotNull(projects.deletedAt));
    return new Map(rows.map((r) => [r.id, r.authorId]));
  },

  /**
   * Marks the project deleted. Returns false if it doesn't exist or is already
   * deleted, so two deletes can't both succeed.
   */
  async softDelete(id: string, exec: Executor = db): Promise<boolean> {
    const rows = await exec
      .update(projects)
      .set({ deletedAt: new Date() })
      .where(and(eq(projects.id, id), isNull(projects.deletedAt)))
      .returning({ id: projects.id });
    return rows.length > 0;
  },

  /** Inserts projects together with any updates they already carry. */
  async insertMany(
    list: Project[],
    exec: Executor = db,
    options: { isSeeded?: boolean } = {}
  ): Promise<void> {
    if (list.length === 0) return;
    await exec.insert(projects).values(list.map((p) => projectToRow(p, options)));
    const updates = list.flatMap((p) => p.updates.map((u) => projectUpdateToRow(p.id, u)));
    if (updates.length > 0) {
      await exec.insert(projectUpdates).values(updates);
    }
  },

  async insert(project: Project, exec: Executor = db): Promise<Project> {
    await ProjectModel.insertMany([project], exec);
    return (await ProjectModel.findById(project.id, exec))!;
  },

  async updateDescription(
    id: string,
    description: string,
    exec: Executor = db
  ): Promise<Project> {
    await exec.update(projects).set({ description }).where(eq(projects.id, id));
    return (await ProjectModel.findById(id, exec))!;
  },

  /** Stores the tagged reviewer list (empty array when none). */
  async setTaggedReviewers(
    id: string,
    reviewerIds: string[],
    exec: Executor = db
  ): Promise<Project> {
    await exec
      .update(projects)
      .set({ taggedReviewerIds: reviewerIds })
      .where(eq(projects.id, id));
    return (await ProjectModel.findById(id, exec))!;
  },

  async addUpdate(
    projectId: string,
    update: ProjectUpdate,
    exec: Executor = db
  ): Promise<Project> {
    await exec.insert(projectUpdates).values(projectUpdateToRow(projectId, update));
    return (await ProjectModel.findById(projectId, exec))!;
  },
};
