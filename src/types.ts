export type Craft =
  | 'UI/UX'
  | 'Product Writing'
  | 'Frontend Dev'
  | 'Brand Design'
  | 'Illustration';

export const CRAFTS: Craft[] = [
  'UI/UX',
  'Product Writing',
  'Frontend Dev',
  'Brand Design',
  'Illustration',
];

export type ReputationLevel = 'New' | 'Rising' | 'Trusted' | 'Expert';

export type FeedbackMark = 'helpful' | 'improved';

export interface User {
  id: string;
  name: string;
  email?: string;
  emailNotifications?: boolean;
  unlockedAchievementIds?: string[];
  role: string;
  bio: string;
  primaryCraft: Craft;
  avatarInitials: string;
  avatarBg: string;
  avatarText: string;
  joinedAt: string;
}

export interface ProjectUpdate {
  id: string;
  imageUrl?: string;
  note: string;
  linkedFeedbackId?: string;
  createdAt: string;
}

export interface Project {
  id: string;
  authorId: string;
  title: string;
  craft: Craft;
  imageUrl?: string;
  liveUrl?: string;
  codeSnippet?: string;
  writingExcerpt?: string;
  description: string;
  pinnedQuestion: string;
  taggedReviewerIds?: string[];
  createdAt: string;
  updates: ProjectUpdate[];
}

export interface FeedbackReport {
  reporterId: string;
  reason: string;
  createdAt: string;
}

export interface FeedbackPin {
  x: number;
  y: number;
}

export interface Feedback {
  id: string;
  projectId: string;
  reviewerId: string;
  craft: Craft;
  body: string;
  nextStep?: string;
  pin?: FeedbackPin;
  mentionedUserIds?: string[];
  mark: FeedbackMark | null;
  markedAt?: string;
  hidden: boolean;
  reports: FeedbackReport[];
  /** Seeded feedback reviewed by the team; present only when true. */
  checkedByTeam?: boolean;
  /**
   * The project was deleted. Only in /api/state: body, next step, pin,
   * mentions and reports are stripped, and the project itself is not sent.
   * The feedback is kept so reviewers keep the reputation it earned.
   */
  projectDeleted?: true;
  /** The deleted project's creator, so reputation can still count unique creators. */
  projectAuthorId?: string;
  createdAt: string;
}

export type NotificationType =
  | 'tagged'
  | 'mention'
  | 'achievement'
  | 'feedback_received'
  | 'feedback_marked';

export interface Notification {
  id: string;
  recipientId: string;
  actorId: string;
  type: NotificationType;
  projectId: string;
  feedbackId?: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface ReviewerSuggestion {
  userId: string;
  reason: string;
  level: ReputationLevel;
  points: number;
}

export interface CraftReputation {
  craft: Craft;
  points: number;
  helpfulCount: number;
  improvedCount: number;
  uniqueCreators: number;
  level: ReputationLevel;
  nextLevel: ReputationLevel | null;
  pointsNeeded: number;
  creatorsNeeded: number;
}

export interface ReviewerSummary {
  totalPoints: number;
  helpfulCount: number;
  improvedCount: number;
  totalMarkedCount: number;
  uniqueCreatorsHelped: number;
  isFoundingReviewer: boolean;
  topCraft: CraftReputation;
  byCraft: Record<Craft, CraftReputation>;
}

export type AchievementId =
  | 'first-helpful'
  | 'work-catalyst'
  | 'rising-tier'
  | 'trusted-tier'
  | 'expert-tier'
  | 'portfolio-mentor'
  | 'multi-craft'
  | 'founding';

export type AchievementTone = 'sky' | 'emerald' | 'purple' | 'gold' | 'indigo';

export interface ReviewerAchievement {
  id: AchievementId;
  title: string;
  badgeLabel?: string;
  description: string;
  shareHeadline?: string;
  tone: AchievementTone;
  unlocked: boolean;
  progressLabel?: string;
}

export const CRAFT_THEME: Record<
  Craft,
  {
    bg: string;
    border: string;
    text: string;
    cardTint: string;
    iconBg: string;
  }
> = {
  'UI/UX': {
    bg: 'bg-[#DFE8EE]',
    border: 'border-[#C7D6E0]',
    text: 'text-[#1E3A5F]',
    cardTint: 'bg-[#EADEC0]',
    iconBg: 'bg-[#CDDCE6]',
  },
  'Product Writing': {
    bg: 'bg-[#DCE8DC]',
    border: 'border-[#C2D6C3]',
    text: 'text-[#1B4D32]',
    cardTint: 'bg-[#EADEC0]',
    iconBg: 'bg-[#C8DEC9]',
  },
  'Frontend Dev': {
    bg: 'bg-[#E3DAC2]',
    border: 'border-[#CEC2A4]',
    text: 'text-[#1E1B14]',
    cardTint: 'bg-[#171511]',
    iconBg: 'bg-[#D6CCB0]',
  },
  'Brand Design': {
    bg: 'bg-[#F0DDD0]',
    border: 'border-[#DFC2AE]',
    text: 'text-[#8C3B1E]',
    cardTint: 'bg-[#EADEC0]',
    iconBg: 'bg-[#E5C9B6]',
  },
  Illustration: {
    bg: 'bg-[#EEDCE0]',
    border: 'border-[#DEC0C7]',
    text: 'text-[#7B283C]',
    cardTint: 'bg-[#EADEC0]',
    iconBg: 'bg-[#E3C7CE]',
  },
};

export const LEVEL_THEME: Record<
  ReputationLevel,
  { bg: string; border: string; text: string }
> = {
  New: {
    bg: 'bg-[#E8DCBA]',
    border: 'border-[#D8C9A2]',
    text: 'text-[#4A4231]',
  },
  Rising: {
    bg: 'bg-[#DFE8EE]',
    border: 'border-[#C7D6E0]',
    text: 'text-[#1E3A5F]',
  },
  Trusted: {
    bg: 'bg-[#E7DDF0]',
    border: 'border-[#D4C3E3]',
    text: 'text-[#542D78]',
  },
  Expert: {
    bg: 'bg-[#F4DFB0]',
    border: 'border-[#E5C98B]',
    text: 'text-[#784708]',
  },
};
