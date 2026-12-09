import { CRAFTS, Craft } from '../../src/types.js';
import { CountedFeedbackRow, StatsModel } from '../models/stats.model.js';

export interface StatsCounts {
  totalFeedback: number;
  markedCount: number;
  /** markedCount / totalFeedback, from 0 to 1 (0 when there is no feedback). */
  markRate: number;
  helpfulCount: number;
  improvedCount: number;
  /** Projects with an "improved" mark, or an update linked to a piece of feedback. */
  loopsClosed: number;
}

export interface DemoStats extends StatsCounts {
  /**
   * Real users' feedback on seeded projects (not team-checked, not hidden, not
   * the author's own). Reported separately and not part of any other number.
   */
  pilotFeedbackOnSeeded: number;
  byCraft: Record<Craft, StatsCounts>;
}

function summarize(
  items: CountedFeedbackRow[],
  closedProjectIds: Set<string>,
  projectIdsInScope?: Set<string>
): StatsCounts {
  const helpfulCount = items.filter((f) => f.mark === 'helpful').length;
  const improvedCount = items.filter((f) => f.mark === 'improved').length;
  const markedCount = helpfulCount + improvedCount;
  const loopsClosed = projectIdsInScope
    ? [...closedProjectIds].filter((id) => projectIdsInScope.has(id)).length
    : closedProjectIds.size;
  return {
    totalFeedback: items.length,
    markedCount,
    markRate: items.length > 0 ? markedCount / items.length : 0,
    helpfulCount,
    improvedCount,
    loopsClosed,
  };
}

/**
 * Demo-day numbers (PRD §13). Counts only real activity: seeded projects
 * (is_seeded), team-checked feedback (checked_by_team), hidden feedback and
 * creators' own comments are all left out.
 */
export async function getDemoStats(): Promise<DemoStats> {
  const [counted, linked, pilotFeedbackOnSeeded] = await Promise.all([
    StatsModel.countedFeedback(),
    StatsModel.linkedUpdates(),
    StatsModel.pilotFeedbackOnSeededCount(),
  ]);

  // A project closes the loop with an "improved" mark, or an update that
  // links to feedback that counts.
  const countedIds = new Set(counted.map((f) => f.id));
  const closedProjectIds = new Set<string>();
  for (const f of counted) {
    if (f.mark === 'improved') closedProjectIds.add(f.projectId);
  }
  for (const u of linked) {
    if (countedIds.has(u.linkedFeedbackId)) closedProjectIds.add(u.projectId);
  }

  // Map each closed project to its craft through the feedback that closed it.
  const projectCraft = new Map(counted.map((f) => [f.projectId, f.craft]));

  const byCraft = {} as Record<Craft, StatsCounts>;
  for (const craft of CRAFTS) {
    const items = counted.filter((f) => f.craft === craft);
    const projectIds = new Set(
      [...projectCraft].filter(([, c]) => c === craft).map(([id]) => id)
    );
    byCraft[craft] = summarize(items, closedProjectIds, projectIds);
  }

  return { ...summarize(counted, closedProjectIds), pilotFeedbackOnSeeded, byCraft };
}
