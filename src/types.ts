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
    bg: 'bg-[#E0F2FE]',
    border: 'border-transparent',
    text: 'text-[#0369A1]',
    cardTint: 'bg-[#F0F9FF]',
    iconBg: 'bg-[#BAE6FD]',
  },
  'Product Writing': {
    bg: 'bg-[#DCFCE7]',
    border: 'border-transparent',
    text: 'text-[#15803D]',
    cardTint: 'bg-[#F0FDF4]',
    iconBg: 'bg-[#BBF7D0]',
  },
  'Frontend Dev': {
    bg: 'bg-[#EEF2FF]',
    border: 'border-transparent',
    text: 'text-[#4338CA]',
    cardTint: 'bg-[#F5F7FF]',
    iconBg: 'bg-[#E0E7FF]',
  },
  'Brand Design': {
    bg: 'bg-[#FFEDD5]',
    border: 'border-transparent',
    text: 'text-[#C2410C]',
    cardTint: 'bg-[#FFF7ED]',
    iconBg: 'bg-[#FED7AA]',
  },
  Illustration: {
    bg: 'bg-[#FCE7F3]',
    border: 'border-transparent',
    text: 'text-[#BE185D]',
    cardTint: 'bg-[#FDF2F8]',
    iconBg: 'bg-[#FBCFE8]',
  },
};

export const LEVEL_THEME: Record<
  ReputationLevel,
  { bg: string; border: string; text: string }
> = {
  New: {
    bg: 'bg-[#F3F4F6]',
    border: 'border-transparent',
    text: 'text-[#4B5563]',
  },
  Rising: {
    bg: 'bg-[#E0F2FE]',
    border: 'border-transparent',
    text: 'text-[#0369A1]',
  },
  Trusted: {
    bg: 'bg-[#F3E8FF]',
    border: 'border-transparent',
    text: 'text-[#7E22CE]',
  },
  Expert: {
    bg: 'bg-[#FEF3C7]',
    border: 'border-transparent',
    text: 'text-[#B45309]',
  },
};
