import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Check,
  ChevronDown,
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
  { pillBg: string; pillText: string }
> = {
  sky: { pillBg: 'bg-[#E0F2FE]', pillText: 'text-[#0369A1]' },
  emerald: { pillBg: 'bg-[#DCFCE7]', pillText: 'text-[#15803D]' },
  purple: { pillBg: 'bg-[#F3E8FF]', pillText: 'text-[#7E22CE]' },
  gold: { pillBg: 'bg-[#FEF3C7]', pillText: 'text-[#B45309]' },
  indigo: { pillBg: 'bg-[#EEF2FF]', pillText: 'text-[#4338CA]' },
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
        (f) => f.reviewerId === user.id && !f.hidden && f.mark === null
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
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#6B7280] hover:text-[#111827] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back</span>
        </button>

        {isOwnProfile && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-3.5 py-1.5 text-xs sm:text-sm font-medium text-[#111827] bg-white border border-[#E5E7EB] rounded-full hover:bg-[#F8F9FA] transition-colors cursor-pointer whitespace-nowrap"
          >
            Edit Profile
          </button>
        )}
      </div>

      {/* Compact Identity & Impact Summary Card */}
      <section className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E5E7EB]">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <span
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center text-base sm:text-lg font-bold shrink-0"
              style={{
                backgroundColor: user.avatarBg,
                color: user.avatarText,
              }}
            >
              {user.avatarInitials}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-[#111827] tracking-tight break-words">
                  {user.name}
                </h1>
                <LevelBadge
                  level={summary.topCraft.level}
                  craft={summary.topCraft.craft}
                />
              </div>
              <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5 break-words">
                {user.role} · {user.primaryCraft}
              </p>
              <p className="mt-2 text-sm text-[#374151] leading-relaxed max-w-2xl break-words">
                {user.bio}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShareTarget({ open: true, achievement: null })}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#4F46E5] bg-[#EEF2FF]/75 border border-[#C7D2FE] rounded-full hover:bg-[#EEF2FF] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start"
          >
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Share Profile</span>
          </button>
        </div>

        <div className="mt-5 pt-5 border-t border-[#E5E7EB] space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <div className="text-xs font-medium text-[#6B7280]">Total Points</div>
              <div className="mt-0.5 text-xl sm:text-2xl font-bold text-[#111827] font-mono tabular-nums">
                {summary.totalPoints}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-[#6B7280]">Marked Helpful</div>
              <div className="mt-0.5 text-xl sm:text-2xl font-bold text-[#111827] font-mono tabular-nums">
                {summary.totalMarkedCount}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-[#6B7280]">Improved Work</div>
              <div className="mt-0.5 text-xl sm:text-2xl font-bold text-[#10B981] font-mono tabular-nums">
                {summary.improvedCount}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-[#6B7280]">People Helped</div>
              <div className="mt-0.5 text-xl sm:text-2xl font-bold text-[#111827] font-mono tabular-nums">
                {summary.uniqueCreatorsHelped}
              </div>
            </div>
          </div>

          {activeCrafts.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6B7280] tabular-nums">
              <span className="font-medium text-[#111827]">Points by craft:</span>
              {activeCrafts.map((rep, idx) => (
                <React.Fragment key={rep.craft}>
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <span>
                    {rep.craft}{' '}
                    <strong className="font-semibold text-[#111827]">
                      {rep.points}
                    </strong>
                  </span>
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Earned Badges in a Compact Vertical Grid */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2 px-1">
          <h2 className="text-sm sm:text-base font-bold text-[#111827] tracking-tight">
            Achievements &amp; Badges
          </h2>
          <span className="text-xs text-[#6B7280] tabular-nums">
            {earnedBadges.length} earned
          </span>
        </div>

        {earnedBadges.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E5E7EB] px-5 py-4 text-sm text-[#6B7280]">
            No badges earned yet. Leave thoughtful critique on projects—creators unlock badges for you when they mark your reviews helpful.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {earnedBadges.map((ach) => {
              const style = BADGE_STYLE[ach.tone];
              return (
                <article
                  key={ach.id}
                  className="bg-white rounded-2xl p-4 border border-[#E5E7EB] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${style.pillBg} ${style.pillText}`}
                    >
                      <BadgeIcon id={ach.id} className="w-3.5 h-3.5" />
                      <span>{ach.badgeLabel || ach.title}</span>
                    </span>
                    <p className="text-xs sm:text-[13px] text-[#374151] leading-relaxed">
                      {ach.description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#F3F4F6] flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setShareTarget({ open: true, achievement: ach })
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA] cursor-pointer whitespace-nowrap"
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
      <section className="bg-white rounded-2xl border border-[#E5E7EB] divide-y divide-[#E5E7EB] overflow-hidden">
        {/* 1. Verified Reviews */}
        <div>
          <button
            type="button"
            aria-expanded={openSection === 'reviews'}
            onClick={() => toggleSection('reviews')}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F8F9FA]/70 transition-colors cursor-pointer min-h-[52px]"
          >
            <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-sm font-semibold text-[#111827]">
                Verified Reviews
              </span>
              <span className="text-xs text-[#6B7280] tabular-nums">
                {summary.totalMarkedCount} marked
                {summary.improvedCount > 0 && ` · ${summary.improvedCount} improved work`}
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#6B7280] shrink-0 transition-transform duration-200 ${
                openSection === 'reviews' ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {openSection === 'reviews' && (
            <div className="px-5 pb-5 pt-2 border-t border-[#F3F4F6] space-y-3">
              <div className="flex items-center gap-1 p-1 bg-[#F8F9FA] rounded-lg w-fit">
                <button
                  type="button"
                  onClick={() => setTimelineFilter('all')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    timelineFilter === 'all'
                      ? 'bg-white text-[#111827] shadow-xs font-semibold'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  All ({summary.totalMarkedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setTimelineFilter('improved')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    timelineFilter === 'improved'
                      ? 'bg-[#DCFCE7] text-[#15803D] font-semibold'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  Improved Work ({summary.improvedCount})
                </button>
              </div>

              {markedReviews.length === 0 ? (
                <p className="py-4 text-sm text-[#6B7280]">
                  No marked feedback in this filter yet.
                </p>
              ) : (
                <div className="divide-y divide-[#F3F4F6]">
                  {markedReviews.map((item) => {
                    const project = projectMap.get(item.projectId);
                    if (!project) return null;
                    const isImproved = item.mark === 'improved';

                    return (
                      <div key={item.id} className="py-3.5 first:pt-1 last:pb-0 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280] tabular-nums">
                          <span>
                            <strong
                              className={
                                isImproved
                                  ? 'font-semibold text-[#15803D]'
                                  : 'font-semibold text-[#111827]'
                              }
                            >
                              {isImproved ? 'Improved My Work · +2 pts' : 'Was Helpful · +1 pt'}
                            </strong>
                            {' · '}
                            {item.craft}
                          </span>
                          <span>{formatShortDate(item.markedAt || item.createdAt)}</span>
                        </div>

                        <p className="text-sm text-[#111827] leading-relaxed break-words">
                          “{item.body}”
                        </p>

                        {item.nextStep && (
                          <p className="text-xs text-[#6B7280] break-words">
                            <span className="font-medium text-[#111827]">Next step: </span>
                            {item.nextStep}
                          </p>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenProject(project.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA] hover:underline cursor-pointer"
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

        {/* 2. Comments & Replies */}
        <div>
          <button
            type="button"
            aria-expanded={openSection === 'comments'}
            onClick={() => toggleSection('comments')}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F8F9FA]/70 transition-colors cursor-pointer min-h-[52px]"
          >
            <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-sm font-semibold text-[#111827]">
                Comments &amp; Replies
              </span>
              <span className="text-xs text-[#6B7280] tabular-nums">
                {userComments.length} {userComments.length === 1 ? 'comment' : 'comments'}
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#6B7280] shrink-0 transition-transform duration-200 ${
                openSection === 'comments' ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {openSection === 'comments' && (
            <div className="px-5 pb-5 pt-2 border-t border-[#F3F4F6]">
              {userComments.length === 0 ? (
                <p className="py-3 text-sm text-[#6B7280]">
                  No general comments or replies posted yet.
                </p>
              ) : (
                <div className="divide-y divide-[#F3F4F6]">
                  {userComments.map((item) => {
                    const project = projectMap.get(item.projectId);
                    if (!project) return null;
                    const isOwnProjectComment = project.authorId === user.id;

                    return (
                      <div key={item.id} className="py-3.5 first:pt-1 last:pb-0 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280] tabular-nums">
                          <span>
                            {isOwnProjectComment ? 'Creator reply' : 'Comment'} · {item.craft}
                          </span>
                          <span>{formatShortDate(item.createdAt)}</span>
                        </div>
                        <p className="text-sm text-[#111827] leading-relaxed break-words">
                          “{item.body}”
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenProject(project.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA] hover:underline cursor-pointer"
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
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F8F9FA]/70 transition-colors cursor-pointer min-h-[52px]"
          >
            <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-sm font-semibold text-[#111827]">
                Posted Projects
              </span>
              <span className="text-xs text-[#6B7280] tabular-nums">
                {userProjects.length} {userProjects.length === 1 ? 'project' : 'projects'}
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#6B7280] shrink-0 transition-transform duration-200 ${
                openSection === 'projects' ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {openSection === 'projects' && (
            <div className="px-5 pb-5 pt-2 border-t border-[#F3F4F6]">
              {userProjects.length === 0 ? (
                <p className="py-3 text-sm text-[#6B7280]">
                  No posted projects yet.
                </p>
              ) : (
                <div className="divide-y divide-[#F3F4F6]">
                  {userProjects.map((proj) => (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => onOpenProject(proj.id)}
                      className="w-full py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-4 text-left group cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-9 rounded-lg overflow-hidden bg-[#F8F9FA] shrink-0 border border-[#E5E7EB]">
                          {proj.imageUrl ? (
                            <img
                              src={proj.imageUrl}
                              alt={proj.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : proj.craft === 'Frontend Dev' ? (
                            <div className="w-full h-full bg-[#111827] text-slate-200 p-1 font-mono text-[8px] leading-tight overflow-hidden">
                              {proj.codeSnippet || proj.description}
                            </div>
                          ) : (
                            <div className="w-full h-full bg-[#DCFCE7]/60 text-[#111827] p-1 text-[8px] leading-tight overflow-hidden">
                              {proj.writingExcerpt || proj.description}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#111827] group-hover:text-[#4F46E5] truncate">
                            {proj.title}
                          </div>
                          <div className="text-xs text-[#6B7280] tabular-nums">
                            {proj.craft} · {formatShortDate(proj.createdAt)}
                          </div>
                        </div>
                      </div>
                      <ArrowUpRight
                        className="w-4 h-4 text-[#9CA3AF] group-hover:text-[#4F46E5] shrink-0"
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
              className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F8F9FA]/70 transition-colors cursor-pointer min-h-[52px]"
            >
              <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-sm font-semibold text-[#111827]">
                  Upcoming Milestones
                </span>
                <span className="text-xs text-[#6B7280] tabular-nums">
                  {upcomingBadges.length} left to unlock
                </span>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[#6B7280] shrink-0 transition-transform duration-200 ${
                  openSection === 'upcoming' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {openSection === 'upcoming' && (
              <div className="px-5 pb-5 pt-2 border-t border-[#F3F4F6]">
                <div className="divide-y divide-[#F3F4F6]">
                  {upcomingBadges.map((ach) => (
                    <div
                      key={ach.id}
                      className="py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#111827]">
                          {ach.title}
                        </div>
                        <div className="text-[#6B7280]">
                          {ach.description}
                        </div>
                      </div>
                      {ach.progressLabel && (
                        <span className="font-mono text-[11px] text-[#6B7280] shrink-0 tabular-nums">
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

interface ReviewersDirectoryProps {
  users: User[];
  projects: Project[];
  feedback: Feedback[];
  onOpenProfile: (userId: string) => void;
}

export function ReviewersDirectory({
  users,
  projects,
  feedback,
  onOpenProfile,
}: ReviewersDirectoryProps) {
  const rankedUsers = useMemo(() => {
    return users
      .map((u) => ({
        user: u,
        summary: computeReviewerSummary(u.id, u.primaryCraft, projects, feedback),
      }))
      .sort((a, b) => b.summary.totalPoints - a.summary.totalPoints);
  }, [users, projects, feedback]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="max-w-2xl mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-[#111827] [text-wrap:balance]">
          Verified Reviewers
        </h1>
        <p className="mt-2 text-base text-[#6B7280]">
          Reputation is earned strictly when creators mark feedback as helpful or work-improving—never from likes or followers.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {rankedUsers.map(({ user, summary }) => (
          <button
            key={user.id}
            type="button"
            onClick={() => onOpenProfile(user.id)}
            className="min-w-0 text-left bg-white rounded-2xl p-5 border border-[#E5E7EB] hover:border-[#D1D5DB] hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
                    style={{
                      backgroundColor: user.avatarBg,
                      color: user.avatarText,
                    }}
                  >
                    {user.avatarInitials}
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-[#111827] truncate">
                      {user.name}
                    </h2>
                    <p className="text-xs text-[#6B7280] truncate">
                      {user.role}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <LevelBadge
                  level={summary.topCraft.level}
                  craft={summary.topCraft.craft}
                />
              </div>

              <p className="mt-3 text-sm text-[#6B7280] line-clamp-2 leading-relaxed">
                {user.bio}
              </p>
            </div>

            <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs text-[#6B7280] tabular-nums">
              <span>
                <strong className="text-[#111827] font-semibold">
                  {summary.totalPoints}
                </strong>{' '}
                total pts
              </span>
              <span>
                <strong className="text-[#111827] font-semibold">
                  {summary.uniqueCreatorsHelped}
                </strong>{' '}
                {summary.uniqueCreatorsHelped === 1 ? 'person helped' : 'people helped'}
              </span>
              <span className="text-[#4F46E5] font-semibold">View →</span>
            </div>
          </button>
        ))}
      </div>
    </main>
  );
}
