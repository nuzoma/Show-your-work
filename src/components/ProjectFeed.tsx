import React, { useMemo, useState } from 'react';
import { ArrowRight, Code2, FileText, FolderKanban, ListFilter, Plus, Search } from 'lucide-react';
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
}

export function ProjectFeed({
  projects,
  users,
  feedback,
  currentUser,
  onOpenProject,
  onOpenProfile,
  onOpenPostModal,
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

  const dockFilterButtons: {
    value: 'All' | 'Mine' | Craft;
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      value: 'All',
      label: 'All Projects',
      icon: <ListFilter className="w-4 h-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />,
    },
    ...(currentUser
      ? [
          {
            value: 'Mine' as const,
            label: `My Projects (${myProjectCount})`,
            icon: <FolderKanban className="w-4 h-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />,
          },
        ]
      : []),
    ...CRAFTS.map((craft) => ({
      value: craft,
      label: craft,
      icon: <CraftIcon craft={craft} className="w-4 h-4 shrink-0" />,
    })),
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      {/* Studio Hero */}
      <section className="mb-10 pb-8 border-b border-[#E2D4AE]">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
          <div className="max-w-2xl space-y-5">
            <h1 className="font-display text-[36px] sm:text-5xl lg:text-[56px] font-semibold tracking-[-0.03em] text-[#111111] leading-[1.08] [text-wrap:balance]">
              Get your work{' '}
              <span className="relative inline-block whitespace-nowrap">
                <span className="relative z-10">portfolio-ready</span>
                <svg
                  viewBox="0 0 320 90"
                  preserveAspectRatio="none"
                  fill="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-x-3.5 -inset-y-1.5 w-[calc(100%+28px)] h-[calc(100%+12px)] text-[#C85A32]"
                >
                  <path
                    d="M44 14C105 4 240 4 294 18C315 26 315 62 290 74C232 86 84 86 26 74C6 66 6 28 30 18C46 11 74 9 98 10"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              </span>
              .
            </h1>

            <p className="text-base sm:text-[17px] text-[#3F392C] leading-relaxed max-w-xl">
              Stop posting into the void. Get structured feedback from people who
              actually know your craft. Give helpful feedback to earn a public
              reputation.
            </p>

            {/* Pin-Line Prompt + Studio Action & Filter Dock */}
            <div className="pt-1 space-y-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#7B7058]">
                <span className="inline-flex flex-col items-center shrink-0" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32]" />
                  <span className="w-[1.5px] h-4 bg-[#111111]/70" />
                </span>
                <span>Tap + to post a project, or filter by craft</span>
              </div>

              <div className="inline-flex items-center flex-wrap gap-1.5 p-1.5 rounded-[28px] bg-[#EADCB8]/90 border border-[#DFCE9F]">
                <button
                  type="button"
                  onClick={onOpenPostModal}
                  aria-label="Post a Project"
                  title="Post a Project"
                  className="w-11 h-11 rounded-full bg-[#111111] text-white hover:bg-[#2A261E] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#111111]"
                >
                  <Plus className="w-5 h-5" strokeWidth={2.2} aria-hidden="true" />
                </button>
                <div
                  role="tablist"
                  aria-label="Filter projects by craft"
                  className="contents"
                >
                  {dockFilterButtons.map((btn) => {
                    const active = selectedCraft === btn.value;
                    return (
                      <button
                        key={btn.value}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedCraft(btn.value)}
                        aria-label={btn.label}
                        title={btn.label}
                        className={`h-10 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] ${
                          active
                            ? 'px-3.5 gap-2 bg-[#FBF5E3] text-[#111111] border border-[#111111] [&>svg]:text-[#C85A32] text-xs font-semibold tabular-nums'
                            : 'w-10 bg-[#DFCFA7]/70 text-[#3F392C] hover:bg-[#FBF5E3] hover:text-[#111111]'
                        }`}
                      >
                        {btn.icon}
                        {active && <span>{btn.label}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Search */}
          {/* <div className="w-full lg:w-80 xl:w-96 shrink-0">
            <div className="relative w-full">
              <Search
                className="w-4 h-4 text-[#7B7058] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={2}
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search projects, questions, or creators..."
                aria-label="Search projects or questions"
                className="w-full pl-11 pr-4 py-3 text-sm bg-[#FBF5E3] rounded-full border border-[#DFCE9F] text-[#111111] placeholder:text-[#7B7058] focus:outline-none focus:border-[#111111]"
              />
            </div>
          </div> */}
        </div>
      </section>

      {/* Compact My Projects Bar */}
      {selectedCraft === 'Mine' && currentUser && myProjectCount > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#5E543E] tabular-nums">
            {myProjectCount} {myProjectCount === 1 ? 'project' : 'projects'} posted by you
          </p>
        </div>
      )}

      {/* Feed Grid */}
      {filteredProjects.length === 0 ? (
        <div className="bg-[#FBF5E3] rounded-3xl p-12 text-center border border-[#E2D4AE]">
          <p className="font-display text-xl font-semibold tracking-tight text-[#111111]">
            {selectedCraft === 'Mine'
              ? 'You haven’t posted a project yet'
              : 'No matching projects yet'}
          </p>
          <p className="text-sm text-[#5E543E] mt-1.5 max-w-md mx-auto">
            {selectedCraft === 'Mine'
              ? 'Share a work in progress and ask one specific question. Reviewers who know your craft will answer it.'
              : 'Try clearing your search or switching back to all projects.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {selectedCraft === 'Mine' && (
              <button
                type="button"
                onClick={onOpenPostModal}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#111111] rounded-full hover:bg-[#2A261E] disabled:opacity-50 cursor-pointer"
              >
                Post your first project
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedCraft('All');
                setQuery('');
              }}
              className="px-4 py-2 text-sm font-semibold rounded-full cursor-pointer text-[#111111] bg-[#F5E9C8] border border-[#D4C49B] hover:border-[#111111]"
            >
              View All Projects
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
                className="min-w-0 bg-[#FBF5E3] rounded-[26px] border border-[#E2D4AE] hover:border-[#111111]/45 transition-colors flex flex-col overflow-hidden"
              >
                {/* Top: Framed Studio Preview */}
                <div className="p-2.5 pb-0">
                  <button
                    type="button"
                    onClick={() => onOpenProject(project.id)}
                    className={`group relative block w-full aspect-[4/3] rounded-[18px] overflow-hidden border border-[#E2D4AE] ${theme.cardTint} text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]`}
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
                      <div className="w-full h-full bg-[#171511] text-[#F5E9C8] p-5 flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#C8BC9E]">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#F5E9C8] shrink-0">
                            <Code2 className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                            <span>{project.codeSnippet ? 'Code Snippet' : 'Repo / Live Demo'}</span>
                          </span>
                          {project.liveUrl && (
                            <span className="truncate max-w-[155px] text-[#D8CCA8] font-mono">
                              {project.liveUrl.replace(/^https?:\/\//, '')}
                            </span>
                          )}
                        </div>
                        {project.codeSnippet ? (
                          <pre className="font-mono text-[11.5px] leading-relaxed text-[#F5E9C8] overflow-hidden line-clamp-6 whitespace-pre-wrap break-words">
                            {project.codeSnippet}
                          </pre>
                        ) : (
                          <div className="space-y-1.5">
                            {project.liveUrl && (
                              <p className="font-mono text-xs text-white truncate">
                                {project.liveUrl.replace(/^https?:\/\//, '')}
                              </p>
                            )}
                            <p className="text-xs leading-relaxed text-[#D8CCA8] line-clamp-4">
                              {project.description || project.pinnedQuestion}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : project.craft === 'Product Writing' ? (
                      <div className="w-full h-full bg-[#EFE3C2] p-5 flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#1B4D32]">
                          <span className="inline-flex items-center gap-1.5 shrink-0">
                            <FileText className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                            <span>{project.writingExcerpt ? 'Writeup Excerpt' : 'Document Link'}</span>
                          </span>
                          {project.liveUrl && (
                            <span className="truncate max-w-[145px] font-normal">
                              {project.liveUrl.replace(/^https?:\/\//, '')}
                            </span>
                          )}
                        </div>
                        <p className="text-[13px] leading-relaxed text-[#111111] line-clamp-6">
                          {project.writingExcerpt || project.description || project.liveUrl}
                        </p>
                      </div>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-[#5E543E]">
                        <CraftIcon craft={project.craft} className="w-8 h-8 mb-2" />
                        <span className="font-display text-sm font-semibold text-[#111111] text-center">
                          {project.title}
                        </span>
                      </div>
                    )}
                  </button>
                </div>

                {/* Card Body */}
                <div className="p-5 flex-1 flex flex-col min-w-0">
                  <div>
                    <CraftTag craft={project.craft} />
                  </div>

                  <h2 className="mt-3 font-display text-[20px] font-semibold tracking-tight text-[#111111] leading-snug line-clamp-2 break-words">
                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="text-left hover:underline underline-offset-4 cursor-pointer"
                    >
                      {project.title}
                    </button>
                  </h2>

                  <div className="mt-1.5 flex items-center flex-wrap gap-1.5 text-xs text-[#7B7058] tabular-nums">
                    {author && (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenProfile(author.id)}
                          className="font-medium text-[#3F392C] hover:text-[#111111] hover:underline cursor-pointer"
                        >
                          {isOwnProject ? `${author.name} (You)` : author.name}
                        </button>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span>
                      {stats.total === 1 ? '1 review' : `${stats.total} reviews`}
                    </span>
                    {isOwnProject && stats.unmarked > 0 ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#D96B43]">
                          {stats.unmarked} to mark
                        </span>
                      </>
                    ) : project.updates.length > 0 ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#2E6F4E]">Updated</span>
                      </>
                    ) : (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatShortDate(project.createdAt)}</span>
                      </>
                    )}
                  </div>

                  {/* Creator's Pinned Question with subtle terracotta wash */}
                  <div className="mt-4 bg-[#F6E9DC]/85 border border-[#EAD3BF] rounded-2xl px-3.5 py-3 flex items-start gap-2.5">
                    <span className="inline-flex flex-col items-center pt-1 shrink-0" aria-hidden="true">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32]" />
                      <span className="w-[1.5px] h-5 bg-[#111111]/55" />
                    </span>
                    <p className="text-[14px] text-[#2F2A20] leading-relaxed line-clamp-3">
                      {project.pinnedQuestion}
                    </p>
                  </div>

                  {/* Full-width Pill CTA */}
                  <div className="mt-auto pt-4">
                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#111111] bg-[#F5E9C8]/75 border border-[#D8C89E] hover:bg-[#111111] hover:text-white hover:border-[#111111] rounded-full transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#111111]"
                    >
                      <span>
                        {isOwnProject
                          ? stats.unmarked > 0
                            ? 'Review & Mark'
                            : 'Manage Project'
                          : 'Leave Feedback'}
                      </span>
                      <ArrowRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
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
