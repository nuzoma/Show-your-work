import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  Check,
  ChevronDown,
  ChevronLeft,
  Compass,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  AchievementId,
  AchievementTone,
  CRAFTS,
  Feedback,
  Project,
  ReviewerAchievement,
  User,
} from '../types';
import {
  computeReviewerAchievements,
  computeReviewerSummary,
  formatShortDate,
} from '../utils/reputation';
import { LevelBadge } from './CraftTag';
import { ShareRecognitionModal } from './ShareRecognitionModal';

interface ReviewerProfileProps {
  user: User;
  allUsers: User[];
  projects: Project[];
  feedback: Feedback[];
  currentUserId: string | null;
  onBack: () => void;
  onOpenProject: (projectId: string) => void;
  onOpenSettings: () => void;
}

type AccordionSection = 'reviews' | 'comments' | 'projects' | 'upcoming';

const BADGE_STYLE: Record<
  AchievementTone,
  { pillBg: string; pillBorder: string; pillText: string }
> = {
  sky: {
    pillBg: 'bg-[#DFE8EE]',
    pillBorder: 'border-[#C7D6E0]',
    pillText: 'text-[#1E3A5F]',
  },
  emerald: {
    pillBg: 'bg-[#DCE8DC]',
    pillBorder: 'border-[#C2D6C3]',
    pillText: 'text-[#1B4D32]',
  },
  purple: {
    pillBg: 'bg-[#E7DDF0]',
    pillBorder: 'border-[#D4C3E3]',
    pillText: 'text-[#542D78]',
  },
  gold: {
    pillBg: 'bg-[#F4DFB0]',
    pillBorder: 'border-[#E5C98B]',
    pillText: 'text-[#784708]',
  },
  indigo: {
    pillBg: 'bg-[#E3DAC2]',
    pillBorder: 'border-[#CEC2A4]',
    pillText: 'text-[#1E1B14]',
  },
};

function BadgeIcon({ id, className }: { id: AchievementId; className?: string }) {
  switch (id) {
    case 'first-helpful':
      return <Check className={className} aria-hidden="true" />;
    case 'work-catalyst':
    case 'founding':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'portfolio-mentor':
      return <Users className={className} aria-hidden="true" />;
    case 'multi-craft':
      return <Compass className={className} aria-hidden="true" />;
    default:
      return <Award className={className} aria-hidden="true" />;
  }
}

export function ReviewerProfile({
  user,
  projects,
  feedback,
  currentUserId,
  onBack,
  onOpenProject,
  onOpenSettings,
}: ReviewerProfileProps) {
  const [openSection, setOpenSection] = useState<AccordionSection | null>(null);
  const [timelineFilter, setTimelineFilter] = useState<'all' | 'improved'>('all');
  const [shareTarget, setShareTarget] = useState<{
    open: boolean;
    achievement?: ReviewerAchievement | null;
  }>({ open: false, achievement: null });

  const isOwnProfile = currentUserId === user.id;

  const summary = useMemo(
    () => computeReviewerSummary(user.id, user.primaryCraft, projects, feedback),
    [user, projects, feedback]
  );

  const achievements = useMemo(
    () =>
      computeReviewerAchievements(
        summary,
        user.name,
        isOwnProfile ? 'you' : 'third-person'
      ),
    [summary, user.name, isOwnProfile]
  );

  const earnedBadges = useMemo(
    () => achievements.filter((a) => a.unlocked),
    [achievements]
  );
  const upcomingBadges = useMemo(
    () => achievements.filter((a) => !a.unlocked),
    [achievements]
  );

  const activeCrafts = useMemo(
    () =>
      CRAFTS.map((craft) => summary.byCraft[craft]).filter(
        (rep) => rep.points > 0 || rep.craft === user.primaryCraft
      ),
    [summary, user.primaryCraft]
  );

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  /** Points that come from team-checked (seeded) feedback, counted the same way as totalPoints. */
  const seededPoints = useMemo(
    () =>
      feedback
        .filter((f) => f.reviewerId === user.id && !f.hidden && f.checkedByTeam)
        .reduce((sum, f) => sum + (f.mark === 'improved' ? 2 : f.mark === 'helpful' ? 1 : 0), 0),
    [feedback, user.id]
  );

  const markedReviews = useMemo(() => {
    return feedback
      .filter(
        (f) =>
          f.reviewerId === user.id &&
          !f.hidden &&
          f.mark !== null &&
          (timelineFilter === 'all' || f.mark === 'improved')
      )
      .sort(
        (a, b) =>
          new Date(b.markedAt || b.createdAt).getTime() -
          new Date(a.markedAt || a.createdAt).getTime()
      );
  }, [feedback, user.id, timelineFilter]);

  const userComments = useMemo(() => {
    return feedback
      .filter(
        // Unmarked comments on a deleted project earned nothing and have no content left.
        (f) => f.reviewerId === user.id && !f.hidden && f.mark === null && !f.projectDeleted
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [feedback, user.id]);

  const userProjects = useMemo(
    () => projects.filter((p) => p.authorId === user.id),
    [projects, user.id]
  );

  const toggleSection = (section: AccordionSection) => {
    setOpenSection((prev) => (prev === section ? null : section));
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2.5 text-sm font-medium text-[#3F392C] hover:text-[#111111] cursor-pointer group"
        >
          <span className="w-10 h-10 rounded-full bg-[#EADCB8] group-hover:bg-[#DFCE9F] text-[#111111] inline-flex items-center justify-center transition-colors">
            <ChevronLeft className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
          </span>
          <span>Back to Feed</span>
        </button>

        <div className="flex items-center gap-2.5">
          {isOwnProfile && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-4 py-2 text-xs font-semibold text-[#111111] bg-[#FBF5E3] border border-[#DFCE9F] rounded-full hover:border-[#111111] transition-colors cursor-pointer whitespace-nowrap"
            >
              Edit Profile
            </button>
          )}
          <button
            type="button"
            onClick={() => setShareTarget({ open: true, achievement: null })}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#111111] rounded-full hover:bg-[#2A261E] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Share Profile</span>
          </button>
        </div>
      </div>

      {/* Top: Reviewer Name, Bio & Large Pill Badge */}
      <section className="bg-[#FBF5E3] rounded-[28px] p-6 sm:p-8 border border-[#E2D4AE] space-y-5">
        <div className="flex items-start gap-4 min-w-0">
          <span
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center text-base sm:text-lg font-bold shrink-0"
            style={{
              backgroundColor: user.avatarBg,
              color: user.avatarText,
            }}
          >
            {user.avatarInitials}
          </span>
          <div className="space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#111111] tracking-[-0.025em] break-words">
                {user.name}
              </h1>
              <LevelBadge
                level={summary.topCraft.level}
                craft={summary.topCraft.craft}
                large
              />
            </div>
            <p className="text-xs sm:text-sm font-medium text-[#7B7058]">
              {user.role} · {user.primaryCraft}
            </p>
            <p className="pt-1 text-[15px] text-[#2F2A20] leading-[1.65] max-w-2xl break-words">
              {user.bio}
            </p>
          </div>
        </div>

        {activeCrafts.length > 0 && (
          <div className="pt-4 border-t border-[#E2D4AE] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#7B7058] tabular-nums">
            <span className="font-semibold text-[#111111]">Points by craft:</span>
            {activeCrafts.map((rep, idx) => (
              <React.Fragment key={rep.craft}>
                {idx > 0 && <span aria-hidden="true">·</span>}
                <span>
                  {rep.craft}{' '}
                  <strong className="font-mono font-bold text-[#111111]">
                    {rep.points}
                  </strong>
                </span>
              </React.Fragment>
            ))}
          </div>
        )}
      </section>

      {/* Stats Section: Clean 2x2 Grid of Rounded Studio Cards */}
      <section aria-label="Reviewer statistics" className="grid grid-cols-2 gap-3.5 sm:gap-4">
        <div className="bg-[#FBF5E3] border border-[#E2D4AE] rounded-[24px] p-5 sm:p-6">
          <div className="text-xs sm:text-sm font-medium text-[#7B7058]">Total Points</div>
          <div className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#111111] tabular-nums">
            {summary.totalPoints}
          </div>
          {seededPoints > 0 && (
            <div
              className="mt-1 text-[11px] text-[#7B7058]"
              title="Points from demo feedback written and checked by the Show Your Work team"
            >
              {seededPoints === summary.totalPoints ? 'All' : seededPoints} checked by team
            </div>
          )}
        </div>
        <div className="bg-[#FBF5E3] border border-[#E2D4AE] rounded-[24px] p-5 sm:p-6">
          <div className="text-xs sm:text-sm font-medium text-[#7B7058]">Marked Helpful</div>
          <div className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#111111] tabular-nums">
            {summary.totalMarkedCount}
          </div>
        </div>
        <div className="bg-[#FBF5E3] border border-[#E2D4AE] rounded-[24px] p-5 sm:p-6">
          <div className="text-xs sm:text-sm font-medium text-[#7B7058]">Improved Work</div>
          <div className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1B4D32] tabular-nums">
            {summary.improvedCount}
          </div>
        </div>
        <div className="bg-[#FBF5E3] border border-[#E2D4AE] rounded-[24px] p-5 sm:p-6">
          <div className="text-xs sm:text-sm font-medium text-[#7B7058]">People Helped</div>
          <div className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#111111] tabular-nums">
            {summary.uniqueCreatorsHelped}
          </div>
        </div>
      </section>

      {/* Earned Badges in a Compact Vertical Grid */}
      <section className="space-y-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[#111111] tracking-tight">
            Achievements &amp; Badges
          </h2>
          <span className="text-xs text-[#7B7058] tabular-nums">
            {earnedBadges.length} earned
          </span>
        </div>

        {earnedBadges.length === 0 ? (
          <div className="bg-[#FBF5E3] rounded-[24px] border border-[#E2D4AE] p-6 text-sm text-[#5E543E]">
            No badges earned yet. Leave thoughtful critique on projects—creators unlock badges for you when they mark your reviews helpful.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {earnedBadges.map((ach) => {
              const style = BADGE_STYLE[ach.tone];
              return (
                <article
                  key={ach.id}
                  className="bg-[#FBF5E3] rounded-[24px] p-4 sm:p-5 border border-[#E2D4AE] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-semibold ${style.pillBg} ${style.pillBorder} ${style.pillText}`}
                    >
                      <BadgeIcon id={ach.id} className="w-3.5 h-3.5" />
                      <span>{ach.badgeLabel || ach.title}</span>
                    </span>
                    <p className="text-xs sm:text-[13px] text-[#3F392C] leading-relaxed">
                      {ach.description}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[#E7DAB7] flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setShareTarget({ open: true, achievement: ach })
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                    >
                      <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Share badge</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Clean Accordion for Reviews, Comments, Projects & Upcoming Milestones */}
      <section className="bg-[#FBF5E3] rounded-[26px] border border-[#E2D4AE] divide-y divide-[#E2D4AE] overflow-hidden">
        {/* 1. Verified Reviews */}
        <div>
          <button
            type="button"
            aria-expanded={openSection === 'reviews'}
            onClick={() => toggleSection('reviews')}
            className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#EFE3C2]/55 transition-colors cursor-pointer min-h-[54px]"
          >
            <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-sm font-semibold text-[#111111]">
                Verified Reviews
              </span>
              <span className="text-xs text-[#7B7058] tabular-nums">
                {summary.totalMarkedCount} marked
                {summary.improvedCount > 0 && ` · ${summary.improvedCount} improved work`}
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#5E543E] shrink-0 transition-transform duration-200 ${
                openSection === 'reviews' ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {openSection === 'reviews' && (
            <div className="px-6 pb-5 pt-2 border-t border-[#E2D4AE] space-y-3">
              <div className="flex items-center gap-1 p-1 bg-[#EADCB8]/90 border border-[#DFCE9F] rounded-full w-fit">
                <button
                  type="button"
                  onClick={() => setTimelineFilter('all')}
                  className={`px-3 py-1 text-xs font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                    timelineFilter === 'all'
                      ? 'bg-[#FBF5E3] text-[#111111] font-semibold'
                      : 'text-[#3F392C] hover:text-[#111111]'
                  }`}
                >
                  All ({summary.totalMarkedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setTimelineFilter('improved')}
                  className={`px-3 py-1 text-xs font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                    timelineFilter === 'improved'
                      ? 'bg-[#DCE8DC] text-[#1B4D32] font-semibold'
                      : 'text-[#3F392C] hover:text-[#111111]'
                  }`}
                >
                  Improved Work ({summary.improvedCount})
                </button>
              </div>

              {markedReviews.length === 0 ? (
                <p className="py-4 text-sm text-[#7B7058]">
                  No marked feedback in this filter yet.
                </p>
              ) : (
                <div className="divide-y divide-[#E2D4AE]">
                  {markedReviews.map((item) => {
                    const project = projectMap.get(item.projectId);
                    if (!project && !item.projectDeleted) return null;
                    const isImproved = item.mark === 'improved';

                    return (
                      <div key={item.id} className="py-3.5 first:pt-2 last:pb-0 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7B7058] tabular-nums">
                          <span>
                            <strong
                              className={
                            isImproved
                              ? 'font-bold text-[#1B4D32]'
                              : 'font-bold text-[#111111]'
                          }
                            >
                              {isImproved ? 'Improved My Work · +2 pts' : 'Was Helpful · +1 pt'}
                            </strong>
                            {' · '}
                            {item.craft}
                            {item.checkedByTeam && (
                              <span className="ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold text-[#4A4231] bg-[#E8DCBA] border border-[#D8C9A2]">
                                Checked by team
                              </span>
                            )}
                          </span>
                          <span>{formatShortDate(item.markedAt || item.createdAt)}</span>
                        </div>

                        {project ? (
                          <>
                            <p className="text-[15px] text-[#2F2A20] leading-[1.65] break-words">
                              “{item.body}”
                            </p>

                            {item.nextStep && (
                              <p className="text-xs text-[#7B7058] break-words">
                                <span className="font-semibold text-[#111111]">Next step: </span>
                                {item.nextStep}
                              </p>
                            )}

                            <button
                              type="button"
                              onClick={() => onOpenProject(project.id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#111111] underline underline-offset-4 hover:opacity-75 cursor-pointer"
                            >
                              <span>{project.title}</span>
                              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </>
                        ) : (
                          <p className="text-sm text-[#7B7058] italic">
                            Review on a deleted project
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2. Comments & Replies */}
        <div>
          <button
            type="button"
            aria-expanded={openSection === 'comments'}
            onClick={() => toggleSection('comments')}
            className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#EFE3C2]/55 transition-colors cursor-pointer min-h-[54px]"
          >
            <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-sm font-semibold text-[#111111]">
                Comments &amp; Replies
              </span>
              <span className="text-xs text-[#7B7058] tabular-nums">
                {userComments.length} {userComments.length === 1 ? 'comment' : 'comments'}
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#5E543E] shrink-0 transition-transform duration-200 ${
                openSection === 'comments' ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {openSection === 'comments' && (
            <div className="px-6 pb-5 pt-2 border-t border-[#E2D4AE] divide-y divide-[#E2D4AE]">
              {userComments.length === 0 ? (
                <p className="py-3 text-sm text-[#7B7058]">
                  No general comments or replies posted yet.
                </p>
              ) : (
                <div className="divide-y divide-[#E2D4AE]">
                  {userComments.map((item) => {
                    const project = projectMap.get(item.projectId);
                    if (!project) return null;
                    const isOwnProjectComment = project.authorId === user.id;

                    return (
                      <div key={item.id} className="py-3.5 first:pt-2 last:pb-0 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7B7058] tabular-nums">
                          <span>
                            {isOwnProjectComment ? 'Creator reply' : 'Comment'} · {item.craft}
                          </span>
                          <span>{formatShortDate(item.createdAt)}</span>
                        </div>
                        <p className="text-[15px] text-[#2F2A20] leading-[1.65] break-words">
                          “{item.body}”
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenProject(project.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#111111] underline underline-offset-4 hover:opacity-75 cursor-pointer"
                        >
                          <span>{project.title}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 3. Posted Projects */}
        <div>
          <button
            type="button"
            aria-expanded={openSection === 'projects'}
            onClick={() => toggleSection('projects')}
            className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#EFE3C2]/55 transition-colors cursor-pointer min-h-[54px]"
          >
            <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-sm font-semibold text-[#111111]">
                Posted Projects
              </span>
              <span className="text-xs text-[#7B7058] tabular-nums">
                {userProjects.length} {userProjects.length === 1 ? 'project' : 'projects'}
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#5E543E] shrink-0 transition-transform duration-200 ${
                openSection === 'projects' ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {openSection === 'projects' && (
            <div className="px-6 pb-5 pt-2 border-t border-[#E2D4AE] divide-y divide-[#E2D4AE]">
              {userProjects.length === 0 ? (
                <p className="py-3 text-sm text-[#7B7058]">
                  No posted projects yet.
                </p>
              ) : (
                <div className="divide-y divide-[#E2D4AE]">
                  {userProjects.map((proj) => (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => onOpenProject(proj.id)}
                      className="w-full py-3 first:pt-2 last:pb-0 flex items-center justify-between gap-4 text-left group cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-9 rounded-xl overflow-hidden bg-[#EFE3C2] shrink-0 border border-[#DFCE9F]">
                          {proj.imageUrl ? (
                            <img
                              src={proj.imageUrl}
                              alt={proj.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : proj.craft === 'Frontend Dev' ? (
                            <div className="w-full h-full bg-[#171511] text-[#F5E9C8] p-1 font-mono text-[8px] leading-tight overflow-hidden">
                              {proj.codeSnippet || proj.description}
                            </div>
                          ) : (
                            <div className="w-full h-full bg-[#DCE8DC] text-[#111111] p-1 text-[8px] leading-tight overflow-hidden">
                              {proj.writingExcerpt || proj.description}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#111111] group-hover:underline truncate">
                            {proj.title}
                          </div>
                          <div className="text-xs text-[#7B7058] tabular-nums">
                            {proj.craft} · {formatShortDate(proj.createdAt)}
                          </div>
                        </div>
                      </div>
                      <ArrowUpRight
                        className="w-4 h-4 text-[#5E543E] group-hover:text-[#111111] shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. Upcoming Milestones */}
        {upcomingBadges.length > 0 && (
          <div>
            <button
              type="button"
              aria-expanded={openSection === 'upcoming'}
              onClick={() => toggleSection('upcoming')}
              className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#EFE3C2]/55 transition-colors cursor-pointer min-h-[54px]"
            >
              <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-sm font-semibold text-[#111111]">
                  Upcoming Milestones
                </span>
                <span className="text-xs text-[#7B7058] tabular-nums">
                  {upcomingBadges.length} left to unlock
                </span>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[#5E543E] shrink-0 transition-transform duration-200 ${
                  openSection === 'upcoming' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {openSection === 'upcoming' && (
              <div className="px-6 pb-5 pt-2 border-t border-[#E2D4AE]">
                <div className="px-6 pb-5 pt-2 border-t border-[#E2D4AE] divide-y divide-[#E2D4AE]">
                  {upcomingBadges.map((ach) => (
                    <div
                      key={ach.id}
                      className="py-3 first:pt-2 last:pb-0 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#111111]">
                          {ach.title}
                        </div>
                        <div className="text-[#7B7058]">
                          {ach.description}
                        </div>
                      </div>
                      {ach.progressLabel && (
                        <span className="font-mono text-[11px] text-[#5E543E] shrink-0 tabular-nums">
                          {ach.progressLabel}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {shareTarget.open && (
        <ShareRecognitionModal
          user={user}
          summary={summary}
          isOwnProfile={isOwnProfile}
          achievement={shareTarget.achievement}
          onClose={() => setShareTarget({ open: false, achievement: null })}
        />
      )}
    </main>
  );
}
