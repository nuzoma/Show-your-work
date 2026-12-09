import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import type { Feedback, FeedbackMark, FeedbackReport } from '../../src/types.js';
import { db, Executor } from '../db/client.js';
import { feedbackReportToRow, feedbackToRow, toFeedback } from '../db/mappers.js';
import { feedback, FeedbackReportRow, feedbackReports, FeedbackRow, projects } from '../db/schema.js';

export type { Feedback, FeedbackMark, FeedbackPin, FeedbackReport } from '../../src/types.js';

/** Loads each item's reports (oldest first) and builds API feedback. */
async function withReports(rows: FeedbackRow[], exec: Executor): Promise<Feedback[]> {
  if (rows.length === 0) return [];
  const reportRows = await exec
    .select()
    .from(feedbackReports)
    .where(
      inArray(
        feedbackReports.feedbackId,
        rows.map((r) => r.id)
      )
    )
    .orderBy(asc(feedbackReports.createdAt), asc(feedbackReports.reporterId));

  const byFeedback = new Map<string, FeedbackReportRow[]>();
  for (const r of reportRows) {
    const list = byFeedback.get(r.feedbackId) ?? [];
    list.push(r);
    byFeedback.set(r.feedbackId, list);
  }
  return rows.map((r) => toFeedback(r, byFeedback.get(r.id) ?? []));
}

const newestFirst = [desc(feedback.createdAt), asc(feedback.id)] as const;

/** Data access for `feedback` and `feedback_reports`. Lists are newest first. */
export const FeedbackModel = {
  async all(exec: Executor = db): Promise<Feedback[]> {
    const rows = await exec.select().from(feedback).orderBy(...newestFirst);
    return withReports(rows, exec);
  },

  async findById(id: string | undefined, exec: Executor = db): Promise<Feedback | undefined> {
    if (!id) return undefined;
    const rows = await exec.select().from(feedback).where(eq(feedback.id, id)).limit(1);
    const [item] = await withReports(rows, exec);
    return item;
  },

  /** True when the feedback exists and belongs to the given project. */
  async existsOnProject(
    id: string,
    projectId: string,
    exec: Executor = db
  ): Promise<boolean> {
    const [row] = await exec
      .select({ id: feedback.id })
      .from(feedback)
      .where(and(eq(feedback.id, id), eq(feedback.projectId, projectId)))
      .limit(1);
    return Boolean(row);
  },

  async findByReviewer(reviewerId: string, exec: Executor = db): Promise<Feedback[]> {
    const rows = await exec
      .select()
      .from(feedback)
      .where(eq(feedback.reviewerId, reviewerId))
      .orderBy(...newestFirst);
    return withReports(rows, exec);
  },

  /** Inserts feedback items together with any reports they already carry. */
  async insertMany(
    list: Feedback[],
    exec: Executor = db,
    options: { checkedByTeam?: boolean } = {}
  ): Promise<void> {
    if (list.length === 0) return;
    await exec.insert(feedback).values(list.map((f) => feedbackToRow(f, options)));
    const reports = list.flatMap((f) => f.reports.map((r) => feedbackReportToRow(f.id, r)));
    if (reports.length > 0) {
      await exec.insert(feedbackReports).values(reports);
    }
  },

  async insert(item: Feedback, exec: Executor = db): Promise<Feedback> {
    await FeedbackModel.insertMany([item], exec);
    return (await FeedbackModel.findById(item.id, exec))!;
  },

  /**
   * One query for marking: the feedback row and the few project fields the
   * mark needs. Undefined if either is missing or the project was deleted.
   */
  async findForMark(
    id: string,
    exec: Executor = db
  ): Promise<{ row: FeedbackRow; project: { id: string; authorId: string; title: string } } | undefined> {
    const [found] = await exec
      .select({
        row: feedback,
        project: { id: projects.id, authorId: projects.authorId, title: projects.title },
      })
      .from(feedback)
      .innerJoin(projects, and(eq(projects.id, feedback.projectId), isNull(projects.deletedAt)))
      .where(eq(feedback.id, id))
      .limit(1);
    return found;
  },

  /** The reports on one feedback item, oldest first. */
  async reportsFor(id: string, exec: Executor = db): Promise<FeedbackReportRow[]> {
    return exec
      .select()
      .from(feedbackReports)
      .where(eq(feedbackReports.feedbackId, id))
      .orderBy(asc(feedbackReports.createdAt), asc(feedbackReports.reporterId));
  },

  /**
   * Sets or clears the mark in one round trip and returns the updated
   * feedback, using `reports` (a mark doesn't change them).
   */
  async setMarkWithReports(
    id: string,
    mark: FeedbackMark | null,
    reports: FeedbackReportRow[],
    exec: Executor = db
  ): Promise<Feedback> {
    const [row] = await exec
      .update(feedback)
      .set({ mark, markedAt: mark === null ? null : new Date() })
      .where(eq(feedback.id, id))
      .returning();
    return toFeedback(row, reports);
  },

  /**
   * A reviewer's feedback for reputation, in one query: no reports, but each
   * item carries its project's author (deleted projects included, so points
   * earned on them still count).
   */
  async findByReviewerForReputation(reviewerId: string, exec: Executor = db): Promise<Feedback[]> {
    const rows = await exec
      .select({ row: feedback, projectAuthorId: projects.authorId })
      .from(feedback)
      .innerJoin(projects, eq(projects.id, feedback.projectId))
      .where(eq(feedback.reviewerId, reviewerId))
      .orderBy(...newestFirst);
    return rows.map(({ row, projectAuthorId }) => ({ ...toFeedback(row, []), projectAuthorId }));
  },

  /** Sets or clears the creator's mark; markedAt follows the mark. */
  async setMark(
    id: string,
    mark: FeedbackMark | null,
    exec: Executor = db
  ): Promise<Feedback> {
    await exec
      .update(feedback)
      .set({ mark, markedAt: mark === null ? null : new Date() })
      .where(eq(feedback.id, id));
    return (await FeedbackModel.findById(id, exec))!;
  },

  async setHidden(id: string, hidden: boolean, exec: Executor = db): Promise<Feedback> {
    await exec.update(feedback).set({ hidden }).where(eq(feedback.id, id));
    return (await FeedbackModel.findById(id, exec))!;
  },

  /** Adds a report; a repeat report by the same user is ignored. */
  async addReport(
    feedbackId: string,
    report: FeedbackReport,
    exec: Executor = db
  ): Promise<Feedback> {
    await exec
      .insert(feedbackReports)
      .values(feedbackReportToRow(feedbackId, report))
      .onConflictDoNothing();
    return (await FeedbackModel.findById(feedbackId, exec))!;
  },
};
