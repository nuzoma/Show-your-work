import React, { useMemo, useState } from 'react';
import { ArrowRight, Code2, FileText, Search } from 'lucide-react';
import { CRAFTS, CRAFT_THEME, Craft, Feedback, Project, User } from '../types';
import { formatShortDate } from '../utils/reputation';
import { CraftIcon, CraftTag } from './CraftTag';

interface ProjectFeedProps {
  projects: Project[];
  users: User[];
  feedback: Feedback[];
  currentUser: User | null;
  onOpenProject: (projectId: string) => void;
  onOpenProfile: (userId: string) => void;
  onOpenPostModal: () => void;
  onSeedDemoProjects?: () => Promise<void>;
  seedingDemo?: boolean;
}

export function ProjectFeed({
  projects,
  users,
  feedback,
  currentUser,
  onOpenProject,
  onOpenProfile,
  onOpenPostModal,
  onSeedDemoProjects,
  seedingDemo = false,
}: ProjectFeedProps) {
  const [selectedCraft, setSelectedCraft] = useState<'All' | 'Mine' | Craft>('All');
  const [query, setQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const feedbackStats = useMemo(() => {
    const counts = new Map<string, { total: number; unmarked: number }>();
    for (const f of feedback) {
      if (f.hidden) continue;
      const proj = projectMap.get(f.projectId);
      const isAuthorComment = proj?.authorId === f.reviewerId;
      const prev = counts.get(f.projectId) || { total: 0, unmarked: 0 };
      prev.total += 1;
      if (f.mark === null && !isAuthorComment) prev.unmarked += 1;
      counts.set(f.projectId, prev);
    }
    return counts;
  }, [feedback, projectMap]);

  const myProjectCount = useMemo(
    () =>
      currentUser
        ? projects.filter((p) => p.authorId === currentUser.id).length
        : 0,
    [projects, currentUser]
  );

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (selectedCraft === 'Mine') {
        if (!currentUser || p.authorId !== currentUser.id) return false;
      } else if (selectedCraft !== 'All' && p.craft !== selectedCraft) {
        return false;
      }
      if (!q) return true;
      const author = userMap.get(p.authorId);
      return (
        p.title.toLowerCase().includes(q) ||
        p.pinnedQuestion.toLowerCase().includes(q) ||
        p.craft.toLowerCase().includes(q) ||
        (author?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [projects, selectedCraft, query, userMap, currentUser]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Hero Section */}
      <section className="mb-9">
        <div className="max-w-2xl">
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#111827] leading-[1.12] [text-wrap:balance]">
            Get your work portfolio-ready.
          </h1>
          <p className="mt-3.5 text-base sm:text-[17px] text-[#6B7280] leading-relaxed max-w-[600px]">
            Stop posting into the void. Get structured feedback from people who actually know your craft. Give helpful feedback to earn a public reputation.
          </p>
          <div className="mt-6">
            <button
              type="button"
              onClick={onOpenPostModal}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm sm:text-base font-semibold text-white bg-[#4F46E5] rounded-full hover:bg-[#4338CA] transition-colors shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#4F46E5]"
            >
              <span>Post a Project</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div
            role="tablist"
            aria-label="Filter projects by craft"
            className="flex items-center gap-1.5 p-1 bg-white rounded-xl border border-[#E5E7EB] overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCraft === 'All'}
              onClick={() => setSelectedCraft('All')}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCraft === 'All'
                  ? 'bg-[#4F46E5] text-white'
                  : 'text-[#6B7280] hover:text-[#111827] hover:bg-[#F8F9FA]'
              }`}
            >
              All Projects
            </button>
            {currentUser && (
              <button
                type="button"
                role="tab"
                aria-selected={selectedCraft === 'Mine'}
                onClick={() => setSelectedCraft('Mine')}
                className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  selectedCraft === 'Mine'
                    ? 'bg-[#4F46E5] text-white'
                    : 'text-[#6B7280] hover:text-[#111827] hover:bg-[#F8F9FA]'
                }`}
              >
                My Projects ({myProjectCount})
              </button>
            )}
            {CRAFTS.map((craft) => (
              <button
                key={craft}
                type="button"
                role="tab"
                aria-selected={selectedCraft === craft}
                onClick={() => setSelectedCraft(craft)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCraft === craft
                    ? 'bg-[#4F46E5] text-white'
                    : 'text-[#6B7280] hover:text-[#111827] hover:bg-[#F8F9FA]'
                }`}
              >
                {craft}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search
              className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects or questions..."
              aria-label="Search projects or questions"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white rounded-xl border border-[#E5E7EB] text-[#111827] placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </div>
        </div>
      </section>

      {/* My Projects Helper Strip */}
      {selectedCraft === 'Mine' && currentUser && myProjectCount > 0 && onSeedDemoProjects && (
        <div className="mb-6 bg-white border border-[#E5E7EB] rounded-2xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-sm text-[#6B7280]">
            Showing your <strong className="text-[#111827]">{myProjectCount}</strong> posted{' '}
            {myProjectCount === 1 ? 'project' : 'projects'}. Open any project to mark reviews as{' '}
            <strong className="text-[#111827]">Was Helpful</strong> or{' '}
            <strong className="text-[#10B981]">Improved My Work</strong>, or post a progress update.
          </div>
          <button
            type="button"
            disabled={seedingDemo}
            onClick={onSeedDemoProjects}
            className="px-4 py-2 text-xs font-semibold text-[#4F46E5] bg-[#EEF2FF] hover:bg-[#E0E7FF] rounded-full transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 self-start sm:self-auto"
          >
            {seedingDemo ? 'Adding Demo Projects...' : '+ Add 2 More Demo Projects'}
          </button>
        </div>
      )}

      {/* Newest-First Dribbble-Style Grid */}
      {filteredProjects.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-[#E5E7EB]">
          <p className="text-base font-semibold text-[#111827]">
            {selectedCraft === 'Mine'
              ? 'You haven’t posted a project yet'
              : 'No matching projects yet'}
          </p>
          <p className="text-sm text-[#6B7280] mt-1 max-w-md mx-auto">
            {selectedCraft === 'Mine'
              ? 'Post your own work above, or add 2 sample projects with incoming feedback so you can immediately test marking reviews and posting updates.'
              : 'Try clearing your search or switching back to all projects.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {selectedCraft === 'Mine' && onSeedDemoProjects && (
              <button
                type="button"
                disabled={seedingDemo}
                onClick={onSeedDemoProjects}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#4F46E5] rounded-full hover:bg-[#4338CA] disabled:opacity-50 cursor-pointer"
              >
                {seedingDemo
                  ? 'Adding Demo Projects...'
                  : 'Add 2 Demo Projects with Feedback'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedCraft('All');
                setQuery('');
              }}
              className={`px-4 py-2 text-sm font-medium rounded-full cursor-pointer ${
                selectedCraft === 'Mine'
                  ? 'text-[#111827] bg-white border border-[#E5E7EB] hover:bg-[#F8F9FA]'
                  : 'text-white bg-[#4F46E5] hover:bg-[#4338CA]'
              }`}
            >
              View All Projects
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {filteredProjects.map((project) => {
            const author = userMap.get(project.authorId);
            const stats = feedbackStats.get(project.id) || {
              total: 0,
              unmarked: 0,
            };
            const theme = CRAFT_THEME[project.craft];
            const imageFailed = failedImages[project.id];
            const hasImage = Boolean(project.imageUrl) && !imageFailed;
            const isOwnProject = currentUser?.id === project.authorId;

            return (
              <article
                key={project.id}
                className="bg-white rounded-2xl p-3.5 border border-[#E5E7EB]/80 shadow-[0_2px_14px_rgba(17,24,39,0.04)] hover:shadow-[0_12px_30px_rgba(17,24,39,0.08)] transition-shadow duration-200 flex flex-col"
              >
                {/* Top: Craft-Native Preview */}
                <button
                  type="button"
                  onClick={() => onOpenProject(project.id)}
                  className={`group relative block w-full aspect-[4/3] rounded-xl overflow-hidden ${theme.cardTint} text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]`}
                >
                  {hasImage ? (
                    <img
                      src={project.imageUrl}
                      alt={project.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({
                          ...prev,
                          [project.id]: true,
                        }))
                      }
                      className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                    />
                  ) : project.craft === 'Frontend Dev' ? (
                    <div className="w-full h-full bg-[#111827] text-slate-200 p-4 flex flex-col justify-between">
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                          <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Code &amp; Architecture</span>
                        </span>
                        {project.liveUrl && (
                          <span className="truncate max-w-[140px]">
                            {project.liveUrl.replace(/^https?:\/\//, '')}
                          </span>
                        )}
                      </div>
                      <pre className="font-mono text-[11.5px] leading-relaxed text-slate-200 overflow-hidden line-clamp-6 whitespace-pre-wrap break-words">
                        {project.codeSnippet || project.description}
                      </pre>
                    </div>
                  ) : project.craft === 'Product Writing' ? (
                    <div className="w-full h-full bg-[#F0FDF4] p-4 flex flex-col justify-between border border-[#DCFCE7]">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#15803D]">
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy &amp; Writeup</span>
                      </div>
                      <p className="text-[13px] leading-relaxed text-[#111827] line-clamp-6 bg-white rounded-lg p-3 border border-[#E5E7EB]">
                        {project.writingExcerpt || project.description}
                      </p>
                    </div>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-[#6B7280]">
                      <CraftIcon craft={project.craft} className="w-8 h-8 mb-2" />
                      <span className="text-sm font-semibold text-[#111827] text-center">
                        {project.title}
                      </span>
                    </div>
                  )}
                </button>

                {/* Middle: Title, Craft Tag & Unboxed Metadata */}
                <div className="pt-4 px-1 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-[17px] font-semibold text-[#111827] leading-snug">
                      <button
                        type="button"
                        onClick={() => onOpenProject(project.id)}
                        className="text-left hover:underline underline-offset-4 cursor-pointer"
                      >
                        {project.title}
                      </button>
                    </h2>
                    <CraftTag craft={project.craft} />
                  </div>

                  <div className="mt-2 flex items-center flex-wrap gap-1.5 text-xs text-[#6B7280]">
                    {author && (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenProfile(author.id)}
                          className="font-medium text-[#111827] hover:underline cursor-pointer"
                        >
                          {isOwnProject ? `${author.name} (You)` : author.name}
                        </button>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="tabular-nums">
                      {formatShortDate(project.createdAt)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {stats.total === 1 ? '1 review' : `${stats.total} reviews`}
                    </span>
                    {isOwnProject && stats.unmarked > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#4F46E5] font-semibold tabular-nums">
                          {stats.unmarked} to mark
                        </span>
                      </>
                    )}
                    {project.updates.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#15803D] font-medium">
                          Updated
                        </span>
                      </>
                    )}
                  </div>

                  {/* Bottom: Creator's Specific Question + Outlined Action Button */}
                  <div className="mt-4 pt-3 border-t border-[#E5E7EB] flex flex-col gap-3.5 flex-1 justify-between">
                    <div className="bg-[#F8F9FA] rounded-xl px-3.5 py-3 space-y-1">
                      <div className="text-[11px] font-semibold text-[#6B7280]">
                        Feedback question
                      </div>
                      <p className="text-[14px] font-medium text-[#111827] leading-snug">
                        {project.pinnedQuestion}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl border transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#4F46E5] ${
                        isOwnProject && stats.unmarked > 0
                          ? 'bg-[#EEF2FF]/60 border-[#C7D2FE] text-[#4F46E5] hover:bg-[#EEF2FF]'
                          : 'bg-white border-[#D1D5DB] text-[#111827] hover:border-[#4F46E5] hover:text-[#4F46E5] hover:bg-[#EEF2FF]/30'
                      }`}
                    >
                      <span>
                        {isOwnProject
                          ? stats.unmarked > 0
                            ? 'Mark Helpful Feedback'
                            : 'Manage & Post Update'
                          : 'Leave Feedback'}
                      </span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
