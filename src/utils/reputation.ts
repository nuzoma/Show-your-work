import {
  CRAFTS,
  Craft,
  CraftReputation,
  Feedback,
  Project,
  ReputationLevel,
  ReviewerAchievement,
  ReviewerSummary,
} from '../types.js';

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
      // Feedback on a deleted project carries its creator, since the project isn't sent.
      const creatorId = projectMap.get(item.projectId)?.authorId ?? item.projectAuthorId;
      if (creatorId) {
        creatorIds.add(creatorId);
        allCreatorIds.add(creatorId);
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
  const possessive =
    perspective === 'you' ? 'your' : `${reviewerName.split(' ')[0]}’s`;

  if (summary.improvedCount > 0 && creators > 0) {
    return {
      tierTitle,
      headline: `${creators} ${creatorWord} got their projects to a better place as a result of ${possessive} reviews.`,
      subline: `${summary.totalMarkedCount} ${
        summary.totalMarkedCount === 1 ? 'review' : 'reviews'
      } marked helpful · ${summary.improvedCount} improved work`,
    };
  }

  if (summary.totalMarkedCount > 0 && creators > 0) {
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
  summary: ReviewerSummary,
  reviewerName?: string,
  perspective: 'you' | 'third-person' = 'you'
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

  const people = summary.uniqueCreatorsHelped;
  const peopleWord = people === 1 ? 'person' : 'people';
  const firstName = reviewerName?.trim().split(/\s+/)[0] || 'this reviewer';
  const possessive = perspective === 'you' ? 'your' : `${firstName}’s`;
  const thirdPersonPossessive = `${firstName}’s`;

  const impactSentence =
    people > 0
      ? `${people} ${peopleWord} got their projects to a better place as a result of ${possessive} reviews.`
      : 'Earned by delivering trusted, actionable critique across creators.';
  const thirdPersonImpact =
    people > 0
      ? `${people} ${peopleWord} got their projects to a better place as a result of ${thirdPersonPossessive} reviews.`
      : `${firstName} earned verified reviewer recognition on Show Your Work.`;

  return [
    {
      id: 'expert-tier',
      title: 'Expert Reviewer',
      badgeLabel: `Expert Reviewer · ${summary.topCraft.craft}`,
      description: hasExpert
        ? impactSentence
        : 'Reach 15+ points from 2+ creators in one craft.',
      shareHeadline: thirdPersonImpact,
      tone: 'gold',
      unlocked: hasExpert,
      progressLabel: hasExpert ? undefined : `${summary.topCraft.points} / 15 pts`,
    },
    {
      id: 'trusted-tier',
      title: 'Trusted Reviewer',
      badgeLabel: `Trusted Reviewer · ${summary.topCraft.craft}`,
      description: hasTrusted
        ? impactSentence
        : 'Reach 5+ points from 2+ creators in one craft.',
      shareHeadline: thirdPersonImpact,
      tone: 'purple',
      unlocked: hasTrusted,
      progressLabel: hasTrusted ? undefined : `${summary.topCraft.points} / 5 pts`,
    },
    {
      id: 'rising-tier',
      title: 'Rising Reviewer',
      badgeLabel: `Rising Reviewer · ${summary.topCraft.craft}`,
      description: hasRising
        ? `${people} ${peopleWord} found ${possessive} feedback genuinely helpful.`
        : 'Reach 2+ points from 2+ creators in one craft.',
      shareHeadline: `${people} ${peopleWord} found ${thirdPersonPossessive} reviews genuinely helpful.`,
      tone: 'sky',
      unlocked: hasRising,
      progressLabel: hasRising ? undefined : `${summary.topCraft.points} / 2 pts`,
    },
    {
      id: 'work-catalyst',
      title: 'Work Catalyst',
      badgeLabel: 'Work Catalyst',
      description:
        summary.improvedCount > 0
          ? `${summary.improvedCount} ${
              summary.improvedCount === 1 ? 'project' : 'projects'
            } directly improved from ${possessive} critique.`
          : 'Have a review marked “Improved My Work” (+2 pts).',
      shareHeadline: `${summary.improvedCount} ${
        summary.improvedCount === 1 ? 'project' : 'projects'
      } directly improved from ${thirdPersonPossessive} critique.`,
      tone: 'emerald',
      unlocked: summary.improvedCount >= 1,
      progressLabel:
        summary.improvedCount >= 1
          ? undefined
          : `${summary.improvedCount} / 1 improved`,
    },
    {
      id: 'portfolio-mentor',
      title: 'Portfolio Mentor',
      badgeLabel: 'Portfolio Mentor',
      description:
        people >= 3
          ? `${people} ${peopleWord} pushed their work closer to portfolio-ready standard with ${possessive} help.`
          : 'Help 3 or more creators improve their work.',
      shareHeadline: `${people} ${peopleWord} brought their work closer to portfolio-ready standard with ${thirdPersonPossessive} feedback.`,
      tone: 'emerald',
      unlocked: people >= 3,
      progressLabel: people >= 3 ? undefined : `${people} / 3 people`,
    },
    {
      id: 'multi-craft',
      title: 'Cross-Craft Eye',
      badgeLabel: 'Cross-Craft Eye',
      description:
        earnedCrafts >= 2
          ? `Recognized across ${earnedCrafts} different craft disciplines.`
          : 'Earn helpful marks across 2+ craft disciplines.',
      shareHeadline: `Recognized for helpful critique across ${earnedCrafts} craft disciplines.`,
      tone: 'indigo',
      unlocked: earnedCrafts >= 2,
      progressLabel:
        earnedCrafts >= 2 ? undefined : `${earnedCrafts} / 2 crafts`,
    },
    {
      id: 'first-helpful',
      title: 'First Helpful Mark',
      badgeLabel: 'Verified Helpful',
      description:
        summary.totalMarkedCount >= 1
          ? `${summary.totalMarkedCount} ${
              summary.totalMarkedCount === 1 ? 'review' : 'reviews'
            } marked helpful by creators.`
          : 'Have your first review marked helpful by a creator.',
      shareHeadline: `${summary.totalMarkedCount} ${
        summary.totalMarkedCount === 1 ? 'review' : 'reviews'
      } marked helpful by creators on Show Your Work.`,
      tone: 'sky',
      unlocked: summary.totalMarkedCount >= 1,
      progressLabel:
        summary.totalMarkedCount >= 1
          ? undefined
          : `${summary.totalMarkedCount} / 1 mark`,
    },
    {
      id: 'founding',
      title: 'Founding Reviewer',
      badgeLabel: 'Founding Reviewer',
      description: 'Helped shape early community critique standards from day one.',
      shareHeadline: `${reviewerName || 'Verified reviewer'} helped shape early community critique on Show Your Work.`,
      tone: 'gold',
      unlocked: summary.isFoundingReviewer,
    },
  ];
}


