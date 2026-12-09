import { and, count, eq, isNotNull, ne } from 'drizzle-orm';
import type { Craft, FeedbackMark } from '../../src/types.js';
import { db, Executor } from '../db/client.js';
import { feedback, projects, projectUpdates } from '../db/schema.js';

export interface CountedFeedbackRow {
  id: string;
  projectId: string;
  craft: Craft;
  mark: FeedbackMark | null;
}

export interface LinkedUpdateRow {
  projectId: string;
  linkedFeedbackId: string;
}

/** Lean reads for /api/stats. */
export const StatsModel = {
  /**
   * Feedback that counts toward the demo stats: on a project that isn't
   * seeded, not checked by the team, not hidden, and not the creator's own
   * comment. `craft` is the project's craft.
   */
  async countedFeedback(exec: Executor = db): Promise<CountedFeedbackRow[]> {
    return exec
      .select({
        id: feedback.id,
        projectId: feedback.projectId,
        craft: projects.craft,
        mark: feedback.mark,
      })
      .from(feedback)
      .innerJoin(projects, eq(feedback.projectId, projects.id))
      .where(
        and(
          eq(projects.isSeeded, false),
          eq(feedback.checkedByTeam, false),
          eq(feedback.hidden, false),
          ne(feedback.reviewerId, projects.authorId)
        )
      );
  },

  /**
   * Real feedback on seeded projects: not checked by the team, not hidden, and
   * not the project author's own comment. Counted on its own, nowhere else.
   */
  async pilotFeedbackOnSeededCount(exec: Executor = db): Promise<number> {
    const [row] = await exec
      .select({ n: count() })
      .from(feedback)
      .innerJoin(projects, eq(feedback.projectId, projects.id))
      .where(
        and(
          eq(projects.isSeeded, true),
          eq(feedback.checkedByTeam, false),
          eq(feedback.hidden, false),
          ne(feedback.reviewerId, projects.authorId)
        )
      );
    return row?.n ?? 0;
  },

  /** Project updates that link to a piece of feedback, on projects that aren't seeded. */
  async linkedUpdates(exec: Executor = db): Promise<LinkedUpdateRow[]> {
    const rows = await exec
      .select({
        projectId: projectUpdates.projectId,
        linkedFeedbackId: projectUpdates.linkedFeedbackId,
      })
      .from(projectUpdates)
      .innerJoin(projects, eq(projectUpdates.projectId, projects.id))
      .where(and(eq(projects.isSeeded, false), isNotNull(projectUpdates.linkedFeedbackId)));
    return rows.map((r) => ({ projectId: r.projectId, linkedFeedbackId: r.linkedFeedbackId! }));
  },
};
