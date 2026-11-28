import {
  CRAFTS,
  Craft,
  CraftReputation,
  Feedback,
  Project,
  ReputationLevel,
  ReviewerAchievement,
  ReviewerSummary,
} from '../types';

const DEMO_DAY_CUTOFF = new Date('2026-12-11T23:59:59Z').getTime();

export function computeLevel(points: number, uniqueCreators: number): ReputationLevel {
  if (points >= 15 && uniqueCreators >= 2) return 'Expert';
  if (points >= 5 && uniqueCreators >= 2) return 'Trusted';
  if (points >= 2 && uniqueCreators >= 2) return 'Rising';
  return 'New';
}

function getNextTarget(
  level: ReputationLevel,
  points: number,
  uniqueCreators: number
): { nextLevel: ReputationLevel | null; pointsNeeded: number; creatorsNeeded: number } {
  if (level === 'New') {
    return {
      nextLevel: 'Rising',
      pointsNeeded: Math.max(0, 2 - points),
      creatorsNeeded: Math.max(0, 2 - uniqueCreators),
    };
  }
  if (level === 'Rising') {
    return {
      nextLevel: 'Trusted',
      pointsNeeded: Math.max(0, 5 - points),
      creatorsNeeded: Math.max(0, 2 - uniqueCreators),
    };
  }
  if (level === 'Trusted') {
    return {
      nextLevel: 'Expert',
      pointsNeeded: Math.max(0, 15 - points),
      creatorsNeeded: Math.max(0, 2 - uniqueCreators),
    };
  }
  return { nextLevel: null, pointsNeeded: 0, creatorsNeeded: 0 };
}

export function computeReviewerSummary(
  userId: string,
  primaryCraft: Craft,
  projects: Project[],
  feedbackList: Feedback[]
): ReviewerSummary {
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const userFeedback = feedbackList.filter(
    (f) => f.reviewerId === userId && !f.hidden
  );

  const isFoundingReviewer = userFeedback.some(
    (f) => new Date(f.createdAt).getTime() <= DEMO_DAY_CUTOFF
  );

  const byCraft = {} as Record<Craft, CraftReputation>;
  const allCreatorIds = new Set<string>();
  let totalPoints = 0;
  let totalHelpful = 0;
  let totalImproved = 0;

  for (const craft of CRAFTS) {
    const craftFeedback = userFeedback.filter(
      (f) => f.craft === craft && f.mark !== null
    );
    let points = 0;
    let helpfulCount = 0;
    let improvedCount = 0;
    const creatorIds = new Set<string>();

    for (const item of craftFeedback) {
      const project = projectMap.get(item.projectId);
      if (project) {
        creatorIds.add(project.authorId);
        allCreatorIds.add(project.authorId);
      }
      if (item.mark === 'helpful') {
        points += 1;
        helpfulCount += 1;
      } else if (item.mark === 'improved') {
        points += 2;
        improvedCount += 1;
      }
    }

    const level = computeLevel(points, creatorIds.size);
    const next = getNextTarget(level, points, creatorIds.size);

    byCraft[craft] = {
      craft,
      points,
      helpfulCount,
      improvedCount,
      uniqueCreators: creatorIds.size,
      level,
      nextLevel: next.nextLevel,
      pointsNeeded: next.pointsNeeded,
      creatorsNeeded: next.creatorsNeeded,
    };

    totalPoints += points;
    totalHelpful += helpfulCount;
    totalImproved += improvedCount;
  }

  // Pick top craft by points, breaking ties with the user's primaryCraft
  const ranked = [...Object.values(byCraft)].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (a.craft === primaryCraft) return -1;
    if (b.craft === primaryCraft) return 1;
    return 0;
  });

  return {
    totalPoints,
    helpfulCount: totalHelpful,
    improvedCount: totalImproved,
    totalMarkedCount: totalHelpful + totalImproved,
    uniqueCreatorsHelped: allCreatorIds.size,
    isFoundingReviewer,
    topCraft: ranked[0],
    byCraft,
  };
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function getRecognitionStatement(
  reviewerName: string,
  summary: ReviewerSummary,
  perspective: 'you' | 'third-person'
): {
  tierTitle: string;
  headline: string;
  subline: string;
} {
  const level = summary.topCraft.level;
  const craft = summary.topCraft.craft;
  const tierTitle =
    level === 'New' ? 'Community Reviewer' : `${level} Reviewer · ${craft}`;

  const creators = summary.uniqueCreatorsHelped;
  const creatorWord = creators === 1 ? 'person' : 'people';
  const subject = perspective === 'you' ? 'you' : reviewerName;

  if (summary.improvedCount > 0 && creators > 0) {
    return {
      tierTitle,
      headline: `${creators} ${creatorWord} got their work to portfolio-ready standard because of ${subject}.`,
      subline: `${summary.totalMarkedCount} ${
        summary.totalMarkedCount === 1 ? 'review' : 'reviews'
      } marked helpful · ${summary.improvedCount} improved work`,
    };
  }

  if (summary.totalMarkedCount > 0 && creators > 0) {
    const possessive =
      perspective === 'you' ? 'your' : `${reviewerName.split(' ')[0]}’s`;
    return {
      tierTitle,
      headline: `${creators} ${creatorWord} found ${possessive} reviews helpful.`,
      subline: `${summary.totalMarkedCount} ${
        summary.totalMarkedCount === 1 ? 'review' : 'reviews'
      } marked helpful in ${craft}`,
    };
  }

  return {
    tierTitle,
    headline:
      perspective === 'you'
        ? 'Leave structured feedback to earn verified reviewer recognition.'
        : `${reviewerName} is building verified critique reputation in ${craft}.`,
    subline: 'Reputation is earned strictly when creators mark reviews helpful.',
  };
}

export function computeReviewerAchievements(
  summary: ReviewerSummary
): ReviewerAchievement[] {
  const craftList = Object.values(summary.byCraft);
  const earnedCrafts = craftList.filter(
    (c) => c.helpfulCount + c.improvedCount > 0
  ).length;
  const hasRising = craftList.some(
    (c) => c.level === 'Rising' || c.level === 'Trusted' || c.level === 'Expert'
  );
  const hasTrusted = craftList.some(
    (c) => c.level === 'Trusted' || c.level === 'Expert'
  );
  const hasExpert = craftList.some((c) => c.level === 'Expert');

  return [
    {
      id: 'first-helpful',
      title: 'First Helpful Mark',
      description: 'Had a review marked helpful by a creator.',
      tone: 'sky',
      unlocked: summary.totalMarkedCount >= 1,
      progressLabel:
        summary.totalMarkedCount >= 1
          ? undefined
          : `${summary.totalMarkedCount} / 1 mark`,
    },
    {
      id: 'work-catalyst',
      title: 'Work Catalyst',
      description: 'Review marked as “Improved My Work” (+2 pts).',
      tone: 'emerald',
      unlocked: summary.improvedCount >= 1,
      progressLabel:
        summary.improvedCount >= 1
          ? undefined
          : `${summary.improvedCount} / 1 improved`,
    },
    {
      id: 'rising-tier',
      title: 'Rising Reviewer',
      description: 'Reached Rising tier in any craft (2+ pts, 2 creators).',
      tone: 'sky',
      unlocked: hasRising,
    },
    {
      id: 'trusted-tier',
      title: 'Trusted Reviewer',
      description: 'Reached Trusted tier in any craft (5+ pts, 2 creators).',
      tone: 'purple',
      unlocked: hasTrusted,
    },
    {
      id: 'expert-tier',
      title: 'Expert Reviewer',
      description: 'Reached Expert tier in any craft (15+ pts, 2 creators).',
      tone: 'gold',
      unlocked: hasExpert,
    },
    {
      id: 'portfolio-mentor',
      title: 'Portfolio Mentor',
      description: 'Helped 3 or more creators improve their projects.',
      tone: 'emerald',
      unlocked: summary.uniqueCreatorsHelped >= 3,
      progressLabel:
        summary.uniqueCreatorsHelped >= 3
          ? undefined
          : `${summary.uniqueCreatorsHelped} / 3 people`,
    },
    {
      id: 'multi-craft',
      title: 'Cross-Craft Eye',
      description: 'Earned marked reviews across 2+ craft disciplines.',
      tone: 'indigo',
      unlocked: earnedCrafts >= 2,
      progressLabel:
        earnedCrafts >= 2 ? undefined : `${earnedCrafts} / 2 crafts`,
    },
    {
      id: 'founding',
      title: 'Founding Reviewer',
      description: 'Contributed structured critique during early launch.',
      tone: 'gold',
      unlocked: summary.isFoundingReviewer,
    },
  ];
}


