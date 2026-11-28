import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, Share2, Sparkles } from 'lucide-react';
import {
  CRAFTS,
  Feedback,
  Project,
  User,
} from '../types';
import {
  computeReviewerSummary,
  formatShortDate,
  getRecognitionStatement,
} from '../utils/reputation';
import { CraftTag, FoundingTag, LevelBadge } from './CraftTag';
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

export function ReviewerProfile({
  user,
  projects,
  feedback,
  currentUserId,
  onBack,
  onOpenProject,
  onOpenSettings,
}: ReviewerProfileProps) {
  const [timelineFilter, setTimelineFilter] = useState<'all' | 'improved'>('all');
  const [showShareModal, setShowShareModal] = useState(false);
  const isOwnProfile = currentUserId === user.id;

  const summary = useMemo(
    () => computeReviewerSummary(user.id, user.primaryCraft, projects, feedback),
    [user, projects, feedback]
  );

  const recognition = useMemo(
    () =>
      getRecognitionStatement(
        user.name,
        summary,
        isOwnProfile ? 'you' : 'third-person'
      ),
    [user.name, summary, isOwnProfile]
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

  const userProjects = useMemo(
    () => projects.filter((p) => p.authorId === user.id),
    [projects, user.id]
  );

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#6B7280] hover:text-[#111827] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowShareModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-[#4F46E5] bg-[#EEF2FF]/75 border border-[#C7D2FE] rounded-full hover:bg-[#EEF2FF] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Share Recognition</span>
          </button>

          {isOwnProfile && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-[#111827] bg-white border border-[#E5E7EB] rounded-full hover:bg-[#F8F9FA] transition-colors cursor-pointer whitespace-nowrap"
            >
              Edit Profile &amp; Settings
            </button>
          )}
        </div>
      </div>

      {/* Top Credential Card */}
      <section className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E5E7EB]">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6">
          <div className="flex items-start gap-4 min-w-0">
            <span
              className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold shrink-0"
              style={{
                backgroundColor: user.avatarBg,
                color: user.avatarText,
              }}
            >
              {user.avatarInitials}
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] tracking-tight break-words">
                {user.name}
              </h1>
              <p className="text-sm text-[#6B7280] mt-0.5 break-words">
                {user.role} · Primary craft {user.primaryCraft}
              </p>
              <p className="mt-3 text-[15px] text-[#374151] leading-relaxed max-w-2xl break-words">
                {user.bio}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
            <LevelBadge
              level={summary.topCraft.level}
              craft={summary.topCraft.craft}
              large
            />
            {summary.isFoundingReviewer && <FoundingTag />}
          </div>
        </div>

        {/* Recognition Impact Statement */}
        <div className="mt-6 pt-5 border-t border-[#E5E7EB]">
          <p className="text-base sm:text-lg font-semibold text-[#111827] leading-snug">
            {recognition.headline}
          </p>
        </div>

        {/* Middle: 4-Column Verifiable Stats Strip */}
        <div className="mt-5 pt-5 border-t border-[#E5E7EB] grid grid-cols-2 sm:grid-cols-4 gap-5">
          <div>
            <div className="text-xs font-medium text-[#6B7280]">
              Total Points
            </div>
            <div className="mt-1 text-2xl sm:text-3xl font-bold text-[#111827] font-mono tabular-nums">
              {summary.totalPoints}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-[#6B7280]">
              Reviews Marked Helpful
            </div>
            <div className="mt-1 text-2xl sm:text-3xl font-bold text-[#111827] font-mono tabular-nums">
              {summary.totalMarkedCount}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-[#6B7280]">
              Improved Work Marks
            </div>
            <div className="mt-1 text-2xl sm:text-3xl font-bold text-[#10B981] font-mono tabular-nums">
              {summary.improvedCount}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-[#6B7280]">
              Creators Helped
            </div>
            <div className="mt-1 text-2xl sm:text-3xl font-bold text-[#111827] font-mono tabular-nums">
              {summary.uniqueCreatorsHelped}
            </div>
          </div>
        </div>
      </section>

      {/* Per-Craft Reputation Breakdown */}
      <section className="space-y-3.5">
        <div>
          <h2 className="text-lg font-bold text-[#111827] tracking-tight">
            Reputation by Craft
          </h2>
          <p className="text-sm text-[#6B7280]">
            Points stay specific to each craft and require marks from at least 2 creators.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CRAFTS.map((craft) => {
            const rep = summary.byCraft[craft];
            return (
              <div
                key={craft}
                className="bg-white rounded-2xl p-4 border border-[#E5E7EB] flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <CraftTag craft={craft} />
                  <LevelBadge level={rep.level} />
                </div>

                <div className="flex items-baseline justify-between pt-1">
                  <div>
                    <span className="text-2xl font-bold text-[#111827] font-mono tabular-nums">
                      {rep.points}
                    </span>
                    <span className="text-xs text-[#6B7280] ml-1">pts</span>
                  </div>
                  <span className="text-xs text-[#6B7280] tabular-nums">
                    {rep.uniqueCreators}{' '}
                    {rep.uniqueCreators === 1 ? 'creator' : 'creators'}
                  </span>
                </div>

                <div className="pt-2.5 border-t border-[#E5E7EB] text-xs text-[#6B7280]">
                  {rep.nextLevel ? (
                    <span className="tabular-nums">
                      Next ({rep.nextLevel}):{' '}
                      {rep.pointsNeeded > 0
                        ? `${rep.pointsNeeded} more pt${rep.pointsNeeded === 1 ? '' : 's'}`
                        : 'Points met'}
                      {rep.creatorsNeeded > 0
                        ? ` · ${rep.creatorsNeeded} more creator${rep.creatorsNeeded === 1 ? '' : 's'}`
                        : ''}
                    </span>
                  ) : (
                    <span className="font-medium text-[#15803D]">Highest craft tier earned</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom: Verified Feedback Timeline */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#111827] tracking-tight">
              Verified Critique Timeline
            </h2>
            <p className="text-sm text-[#6B7280]">
              Reviews marked by creators as genuinely useful.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-[#E5E7EB] self-start max-w-full overflow-x-auto">
            <button
              type="button"
              onClick={() => setTimelineFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                timelineFilter === 'all'
                  ? 'bg-[#4F46E5] text-white'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              All Marked ({summary.totalMarkedCount})
            </button>
            <button
              type="button"
              onClick={() => setTimelineFilter('improved')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                timelineFilter === 'improved'
                  ? 'bg-[#4F46E5] text-white'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              Improved My Work ({summary.improvedCount})
            </button>
          </div>
        </div>

        {markedReviews.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center border border-[#E5E7EB]">
            <p className="text-sm font-medium text-[#111827]">
              No marked feedback in this filter yet
            </p>
            <p className="text-xs text-[#6B7280] mt-1">
              Leave actionable critique on projects—creators award points when it helps them improve.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {markedReviews.map((item) => {
              const project = projectMap.get(item.projectId);
              if (!project) return null;
              const isImproved = item.mark === 'improved';

              return (
                <article
                  key={item.id}
                  className={`bg-white rounded-2xl p-4 sm:p-5 space-y-2.5 border ${
                    isImproved
                      ? 'border-[#10B981]/45'
                      : 'border-[#E5E7EB]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center flex-wrap gap-2">
                      {isImproved ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#10B981] text-white">
                          <Sparkles className="w-3 h-3" aria-hidden="true" />
                          <span>Improved My Work · +2 pts</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white text-[#374151] border border-[#D1D5DB]">
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Was Helpful · +1 pt</span>
                        </span>
                      )}
                      <CraftTag craft={item.craft} />
                    </div>

                    <span className="text-xs text-[#6B7280] tabular-nums">
                      {formatShortDate(item.markedAt || item.createdAt)}
                    </span>
                  </div>

                  <p className="text-sm text-[#111827] leading-relaxed break-words">
                    “{item.body}”
                  </p>

                  {item.nextStep && (
                    <p className="text-xs text-[#6B7280] bg-[#F8F9FA] rounded-lg px-3 py-2">
                      <span className="font-semibold text-[#111827]">
                        Next step:{' '}
                      </span>
                      {item.nextStep}
                    </p>
                  )}

                  <div className="pt-1 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA] hover:underline cursor-pointer"
                    >
                      <span>{project.title}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Projects Posted by This Person */}
      {userProjects.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="text-lg font-bold text-[#111827] tracking-tight">
            Posted Projects ({userProjects.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {userProjects.map((proj) => (
              <button
                key={proj.id}
                type="button"
                onClick={() => onOpenProject(proj.id)}
                className="text-left bg-white rounded-2xl p-3 border border-[#E5E7EB] hover:border-[#D1D5DB] hover:shadow-md transition-all cursor-pointer"
              >
                <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#F8F9FA] border border-[#E5E7EB] mb-3">
                  {proj.imageUrl ? (
                    <img
                      src={proj.imageUrl}
                      alt={proj.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : proj.craft === 'Frontend Dev' ? (
                    <div className="w-full h-full bg-[#111827] text-slate-200 p-3 font-mono text-[11px] leading-relaxed overflow-hidden">
                      {proj.codeSnippet || proj.description}
                    </div>
                  ) : (
                    <div className="w-full h-full bg-[#DCFCE7]/50 text-[#111827] p-3 text-xs leading-relaxed overflow-hidden">
                      {proj.writingExcerpt || proj.description}
                    </div>
                  )}
                </div>
                <div className="font-semibold text-sm text-[#111827] truncate">
                  {proj.title}
                </div>
                <div className="text-xs text-[#6B7280] mt-1">
                  {proj.craft} · {formatShortDate(proj.createdAt)}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
      {showShareModal && (
        <ShareRecognitionModal
          user={user}
          summary={summary}
          isOwnProfile={isOwnProfile}
          onClose={() => setShowShareModal(false)}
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
                {summary.isFoundingReviewer && <FoundingTag />}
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
