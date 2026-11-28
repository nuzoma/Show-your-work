import React, { useState } from 'react';
import {
  CheckCircle2,
  Code2,
  FileText,
  ImagePlus,
  LogOut,
  Upload,
  X,
} from 'lucide-react';
import { CRAFTS, Craft, Project, User } from '../types';
import { CraftTag } from './CraftTag';

interface AuthModalProps {
  users: User[];
  currentUser: User | null;
  initialTab?: 'switch' | 'create';
  onSelectUser: (user: User) => void;
  onCreateUser: (payload: {
    name: string;
    role: string;
    bio: string;
    primaryCraft: Craft;
  }) => Promise<void>;
  onSignOut: () => void;
  onClose: () => void;
}

export function AuthModal({
  users,
  currentUser,
  initialTab = 'switch',
  onSelectUser,
  onCreateUser,
  onSignOut,
  onClose,
}: AuthModalProps) {
  const [tab, setTab] = useState<'switch' | 'create'>(initialTab);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [primaryCraft, setPrimaryCraft] = useState<Craft>('UI/UX');
  const [bio, setBio] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onCreateUser({ name, role, bio, primaryCraft });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#111827]/40 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-white rounded-t-2xl sm:rounded-2xl max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-xl border border-[#E5E7EB]">
        <div className="px-4 py-4 sm:px-6 border-b border-[#E5E7EB] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2
              id="auth-modal-title"
              className="text-lg sm:text-xl font-bold text-[#111827] tracking-tight"
            >
              {currentUser ? 'Account & Demo Personas' : 'Sign in to Show Your Work'}
            </h2>
            <p className="text-xs sm:text-sm text-[#6B7280] mt-1">
              Sign in to post projects, leave structured critique, or mark helpful feedback.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-[#6B7280] hover:text-[#111827] hover:bg-[#F8F9FA] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <div className="flex items-center gap-1 p-1 bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl mb-5">
            <button
              type="button"
              onClick={() => setTab('switch')}
              className={`flex-1 py-2 px-3 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'switch'
                  ? 'bg-white text-[#111827] shadow-xs'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              Quick Sign In
            </button>
            <button
              type="button"
              onClick={() => setTab('create')}
              className={`flex-1 py-2 px-3 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'create'
                  ? 'bg-white text-[#111827] shadow-xs'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              Create New Profile
            </button>
          </div>

          {tab === 'switch' ? (
            <div className="space-y-2.5">
              {users.map((user) => {
                const isActive = currentUser?.id === user.id;
                return (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => {
                      onSelectUser(user);
                      onClose();
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isActive
                        ? 'border-[#4F46E5] bg-[#EEF2FF]/60'
                        : 'border-[#E5E7EB] hover:border-[#D1D5DB] hover:bg-[#F8F9FA]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold shrink-0"
                        style={{
                          backgroundColor: user.avatarBg,
                          color: user.avatarText,
                        }}
                      >
                        {user.avatarInitials}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#111827] text-sm truncate">
                            {user.name}
                          </span>
                          {isActive && (
                            <CheckCircle2
                              className="w-4 h-4 text-[#4F46E5] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <p className="text-xs text-[#6B7280] truncate">
                          {user.role} · {user.primaryCraft}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        isActive ? 'text-[#4F46E5]' : 'text-[#6B7280]'
                      }`}
                    >
                      {isActive ? 'Active' : 'Use'}
                    </span>
                  </button>
                );
              })}

              {currentUser && (
                <div className="pt-3 border-t border-[#E5E7EB] flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onSignOut();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#EF4444] hover:bg-[#FEE2E2]/60 px-3 py-1.5 rounded-lg cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-sm font-medium text-[#111827] mb-1"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Jordan Park"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="auth-role"
                    className="block text-sm font-medium text-[#111827] mb-1"
                  >
                    Role
                  </label>
                  <input
                    id="auth-role"
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="e.g., Product Designer"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-craft"
                    className="block text-sm font-medium text-[#111827] mb-1"
                  >
                    Primary Craft
                  </label>
                  <select
                    id="auth-craft"
                    value={primaryCraft}
                    onChange={(e) => setPrimaryCraft(e.target.value as Craft)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm text-[#111827] bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                  >
                    {CRAFTS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-bio"
                  className="block text-sm font-medium text-[#111827] mb-1"
                >
                  Short Bio
                </label>
                <textarea
                  id="auth-bio"
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="What do you design, write, or build?"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5] resize-none"
                />
              </div>

              {error && <p className="text-sm text-[#EF4444]">{error}</p>}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#4F46E5] rounded-full hover:bg-[#4338CA] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Creating...' : 'Continue'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

const SAMPLE_SHOWCASES: { craft: Craft; label: string; url: string }[] = [
  {
    craft: 'UI/UX',
    label: 'SaaS Checkout UI',
    url: '/src/assets/images/project_fintech_checkout_1795847834899.jpg',
  },
  {
    craft: 'Product Writing',
    label: 'Editorial Guide',
    url: '/src/assets/images/project_editorial_handbook_1795847835017.jpg',
  },
  {
    craft: 'Frontend Dev',
    label: 'Analytics Dashboard',
    url: '/src/assets/images/project_climate_dashboard_1795847835948.jpg',
  },
  {
    craft: 'Brand Design',
    label: 'Brand Stationery',
    url: '/src/assets/images/project_botanical_brand_1795847835856.jpg',
  },
  {
    craft: 'Illustration',
    label: 'Mobile Reading App',
    url: '/src/assets/images/project_mobile_habit_1795847836475.jpg',
  },
];

const VISUAL_CRAFTS: Craft[] = ['UI/UX', 'Brand Design', 'Illustration'];

const CRAFT_POST_PROMPTS: Record<
  Craft,
  {
    titlePlaceholder: string;
    questionLabel: string;
    questionPlaceholder: string;
    contextLabel: string;
    contextPlaceholder: string;
    visualLabel: string;
    linkLabel: string;
    linkPlaceholder: string;
  }
> = {
  'UI/UX': {
    titlePlaceholder: 'e.g., Onboarding Checklist Redesign',
    questionLabel: 'Specific UX Question for Reviewers',
    questionPlaceholder:
      'e.g., Is the primary call-to-action obvious on first glance, or does the secondary option compete?',
    contextLabel: 'User Flow, Screen Goals & Constraints',
    contextPlaceholder:
      'Explain who uses this screen, what task they are trying to complete, and any layout constraints.',
    visualLabel: 'Screen Mockup or Interface Image',
    linkLabel: 'Figma or Prototype Link (Optional)',
    linkPlaceholder: 'https://figma.com/file/...',
  },
  'Product Writing': {
    titlePlaceholder: 'e.g., Billing Failure Microcopy & Help Doc',
    questionLabel: 'Specific Editorial Question for Reviewers',
    questionPlaceholder:
      'e.g., Does this copy explain the next step clearly without sounding robotic?',
    contextLabel: 'Reader Audience, Tone & Goals',
    contextPlaceholder:
      'Describe who is reading this copy, what action they need to take, and the voice you aimed for.',
    visualLabel: 'Optional Cover Image or Layout Screenshot',
    linkLabel: 'Google Doc, Notion, or Published Article Link (Optional)',
    linkPlaceholder: 'https://notion.so/...',
  },
  'Frontend Dev': {
    titlePlaceholder: 'e.g., Keyboard-Accessible Data Table',
    questionLabel: 'Specific Engineering Question for Reviewers',
    questionPlaceholder:
      'e.g., Does this state hook handle race conditions cleanly, or is there a simpler pattern?',
    contextLabel: 'Architecture, Stack & Trade-offs',
    contextPlaceholder:
      'Share your framework, performance or accessibility constraints, and what edge cases to check.',
    visualLabel: 'Optional UI Screenshot',
    linkLabel: 'GitHub Repository or Live Demo URL',
    linkPlaceholder: 'https://github.com/username/repo',
  },
  'Brand Design': {
    titlePlaceholder: 'e.g., Botanical Packaging & Stationery Suite',
    questionLabel: 'Specific Brand & Visual Question for Reviewers',
    questionPlaceholder:
      'e.g., Does the monogram feel contemporary next to the wordmark, or too traditional?',
    contextLabel: 'Brand Positioning & Material Context',
    contextPlaceholder:
      'Describe the brand personality, target customer, and where this identity will appear.',
    visualLabel: 'Identity Board or Packaging Image',
    linkLabel: 'Brand Guidelines or Case Study Link (Optional)',
    linkPlaceholder: 'https://...',
  },
  Illustration: {
    titlePlaceholder: 'e.g., Spot Illustration Series for Empty States',
    questionLabel: 'Specific Composition & Style Question for Reviewers',
    questionPlaceholder:
      'e.g., Does the focal character read clearly at small card sizes, or is the background too busy?',
    contextLabel: 'Creative Brief, Medium & Mood',
    contextPlaceholder:
      'Share where this artwork lives, the mood you aimed to convey, and the medium or palette choices.',
    visualLabel: 'Artwork Image',
    linkLabel: 'Full-Resolution Gallery Link (Optional)',
    linkPlaceholder: 'https://...',
  },
};

interface PostProjectModalProps {
  currentUser: User;
  onCreateProject: (payload: {
    title: string;
    craft: Craft;
    imageUrl?: string;
    liveUrl?: string;
    codeSnippet?: string;
    writingExcerpt?: string;
    description: string;
    pinnedQuestion: string;
  }) => Promise<Project>;
  onCreated: (project: Project) => void;
  onClose: () => void;
}

export function PostProjectModal({
  currentUser,
  onCreateProject,
  onCreated,
  onClose,
}: PostProjectModalProps) {
  const initialIsVisual = VISUAL_CRAFTS.includes(currentUser.primaryCraft);
  const initialSample =
    SAMPLE_SHOWCASES.find((s) => s.craft === currentUser.primaryCraft)?.url ||
    SAMPLE_SHOWCASES[0].url;

  const [title, setTitle] = useState('');
  const [craft, setCraft] = useState<Craft>(currentUser.primaryCraft);
  const [imageUrl, setImageUrl] = useState(initialIsVisual ? initialSample : '');
  const [showOptionalImage, setShowOptionalImage] = useState(initialIsVisual);
  const [hasCustomImage, setHasCustomImage] = useState(false);
  const [liveUrl, setLiveUrl] = useState('');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [writingExcerpt, setWritingExcerpt] = useState('');
  const [description, setDescription] = useState('');
  const [pinnedQuestion, setPinnedQuestion] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isVisualCraft = VISUAL_CRAFTS.includes(craft);
  const craftPrompts = CRAFT_POST_PROMPTS[craft];
  const trimmedTitle = title.trim();
  const dynamicQuestionLabel = trimmedTitle
    ? `${craftPrompts.questionLabel} about “${trimmedTitle}”`
    : craftPrompts.questionLabel;

  function handleCraftChange(nextCraft: Craft) {
    setCraft(nextCraft);
    const nextIsVisual = VISUAL_CRAFTS.includes(nextCraft);
    setShowOptionalImage(nextIsVisual);
    if (!hasCustomImage) {
      if (nextIsVisual) {
        const matched = SAMPLE_SHOWCASES.find((s) => s.craft === nextCraft);
        setImageUrl(matched ? matched.url : SAMPLE_SHOWCASES[0].url);
      } else {
        setImageUrl('');
      }
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError('Please pick an image smaller than 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
        setHasCustomImage(true);
        setShowOptionalImage(true);
        setError('');
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !pinnedQuestion.trim()) {
      setError('Please fill in your title, context, and specific question.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const created = await onCreateProject({
        title,
        craft,
        imageUrl: imageUrl.trim() || undefined,
        liveUrl: liveUrl.trim() || undefined,
        codeSnippet:
          craft === 'Frontend Dev' && codeSnippet.trim()
            ? codeSnippet.trim()
            : undefined,
        writingExcerpt:
          craft === 'Product Writing' && writingExcerpt.trim()
            ? writingExcerpt.trim()
            : undefined,
        description,
        pinnedQuestion,
      });
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post project.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#111827]/40 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-modal-title"
    >
      <div className="bg-white rounded-t-2xl sm:rounded-2xl max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-xl border border-[#E5E7EB]">
        {/* Sticky Modal Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-[#E5E7EB] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="post-modal-title"
              className="text-lg sm:text-xl font-bold text-[#111827] tracking-tight"
            >
              Show Your Finished Work
            </h2>
            <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
              Fields adapt to {craft}. Pin one concrete question for reviewers.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-[#6B7280] hover:text-[#111827] hover:bg-[#F8F9FA] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          id="post-project-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 space-y-4 min-w-0"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2 min-w-0">
              <label
                htmlFor="proj-title"
                className="block text-sm font-medium text-[#111827] mb-1"
              >
                Project Title
              </label>
              <input
                id="proj-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={craftPrompts.titlePlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                required
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="proj-craft"
                className="block text-sm font-medium text-[#111827] mb-1"
              >
                Craft Category
              </label>
              <select
                id="proj-craft"
                value={craft}
                onChange={(e) => handleCraftChange(e.target.value as Craft)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm text-[#111827] bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              >
                {CRAFTS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="proj-question"
              className="block text-sm font-medium text-[#111827] mb-1"
            >
              {dynamicQuestionLabel}
            </label>
            <input
              id="proj-question"
              type="text"
              value={pinnedQuestion}
              onChange={(e) => setPinnedQuestion(e.target.value)}
              placeholder={craftPrompts.questionPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              required
            />
          </div>

          {/* Craft-Specific Primary Artifact */}
          {craft === 'Frontend Dev' && (
            <div className="space-y-3.5 p-3.5 rounded-xl bg-[#EEF2FF]/60 border border-[#C7D2FE]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#4338CA]">
                <Code2 className="w-4 h-4 text-[#4338CA]" aria-hidden="true" />
                <span>Code &amp; Repository Details</span>
              </div>

              <div>
                <label
                  htmlFor="proj-link-dev"
                  className="block text-xs font-medium text-[#111827] mb-1"
                >
                  {craftPrompts.linkLabel}
                </label>
                <input
                  id="proj-link-dev"
                  type="url"
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  placeholder={craftPrompts.linkPlaceholder}
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>

              <div>
                <label
                  htmlFor="proj-code"
                  className="block text-xs font-medium text-[#111827] mb-1"
                >
                  Code Snippet to Review (Optional)
                </label>
                <textarea
                  id="proj-code"
                  rows={4}
                  value={codeSnippet}
                  onChange={(e) => setCodeSnippet(e.target.value)}
                  placeholder="Paste the component, hook, or function you want critiqued..."
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E5E7EB] bg-white font-mono text-xs text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5] resize-y"
                />
              </div>
            </div>
          )}

          {craft === 'Product Writing' && (
            <div className="space-y-3.5 p-3.5 rounded-xl bg-[#DCFCE7]/50 border border-[#BBF7D0]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#15803D]">
                <FileText className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
                <span>Copy &amp; Writeup</span>
              </div>

              <div>
                <label
                  htmlFor="proj-writing"
                  className="block text-xs font-medium text-[#111827] mb-1"
                >
                  Writeup / Copy Excerpt
                </label>
                <textarea
                  id="proj-writing"
                  rows={4}
                  value={writingExcerpt}
                  onChange={(e) => setWritingExcerpt(e.target.value)}
                  placeholder="Paste the headline, microcopy, error message, or section you want reviewers to read..."
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E5E7EB] bg-white text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5] resize-y"
                />
              </div>

              <div>
                <label
                  htmlFor="proj-link-write"
                  className="block text-xs font-medium text-[#111827] mb-1"
                >
                  {craftPrompts.linkLabel}
                </label>
                <input
                  id="proj-link-write"
                  type="url"
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  placeholder={craftPrompts.linkPlaceholder}
                  className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="proj-desc"
              className="block text-sm font-medium text-[#111827] mb-1"
            >
              {craftPrompts.contextLabel}
            </label>
            <textarea
              id="proj-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={craftPrompts.contextPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5] resize-none"
              required
            />
          </div>

          {/* Visual Upload / Optional Image Section */}
          {!isVisualCraft && !showOptionalImage ? (
            <button
              type="button"
              onClick={() => setShowOptionalImage(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA] cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add optional screenshot or cover image</span>
            </button>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-[#111827]">
                  {craftPrompts.visualLabel}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {!isVisualCraft && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowOptionalImage(false);
                        setImageUrl('');
                        setHasCustomImage(false);
                      }}
                      className="text-xs text-[#6B7280] hover:text-[#111827] cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111827] hover:bg-[#E5E7EB]/70 cursor-pointer px-2.5 py-1 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-start">
                <div className="sm:col-span-2 aspect-[4/3] rounded-xl overflow-hidden bg-[#F8F9FA] border border-[#E5E7EB]">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt="Project preview"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#6B7280]">
                      <ImagePlus className="w-6 h-6" />
                    </div>
                  )}
                </div>
                <div className="sm:col-span-3 space-y-2.5 min-w-0">
                  <input
                    type="text"
                    value={imageUrl.startsWith('data:') ? '' : imageUrl}
                    onChange={(e) => {
                      setImageUrl(e.target.value);
                      setHasCustomImage(true);
                    }}
                    placeholder="Paste an image URL or pick a sample"
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-xs text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {SAMPLE_SHOWCASES.map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        onClick={() => {
                          setImageUrl(sample.url);
                          setHasCustomImage(true);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          imageUrl === sample.url
                            ? 'bg-[#4F46E5] text-white'
                            : 'bg-[#F8F9FA] border border-[#E5E7EB] text-[#6B7280] hover:text-[#111827]'
                        }`}
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                  {isVisualCraft && (
                    <input
                      type="url"
                      value={liveUrl}
                      onChange={(e) => setLiveUrl(e.target.value)}
                      placeholder={craftPrompts.linkPlaceholder}
                      className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-xs text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          {error && <p className="text-sm text-[#EF4444]">{error}</p>}
        </form>

        {/* Responsive Modal Footer */}
        <div className="px-4 py-3.5 sm:px-6 border-t border-[#E5E7EB] bg-white flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-[#6B7280]">
            <span>Posting in</span>
            <CraftTag craft={craft} />
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#6B7280] hover:text-[#111827] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="post-project-form"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#4F46E5] rounded-full hover:bg-[#4338CA] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {submitting ? 'Publishing...' : 'Publish Project'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HowItWorksModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#111827]/40 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-modal-title"
    >
      <div className="bg-white rounded-t-2xl sm:rounded-2xl max-w-xl w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-xl border border-[#E5E7EB]">
        <div className="px-4 py-4 sm:px-6 border-b border-[#E5E7EB] flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2
              id="how-modal-title"
              className="text-lg sm:text-xl font-bold text-[#111827] tracking-tight"
            >
              How Show Your Work Rewards Usefulness
            </h2>
            <p className="text-xs sm:text-sm text-[#6B7280] mt-1">
              No likes, no follower counts, no popularity contests—only honest critique.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-[#6B7280] hover:text-[#111827] hover:bg-[#F8F9FA] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <ol className="space-y-3 text-sm text-[#374151] mb-6">
            <li className="p-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
              <span className="font-semibold text-[#111827]">1. Post with a question.</span>{' '}
              Creators publish finished work publicly and pin one concrete question they want answered.
            </li>
            <li className="p-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
              <span className="font-semibold text-[#111827]">2. Leave structured feedback.</span>{' '}
              Reviewers answer what works, what to change, and can drop numbered pins directly onto design images.
            </li>
            <li className="p-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB]">
              <span className="font-semibold text-[#111827]">3. Only the creator marks utility.</span>{' '}
              Creators mark helpful reviews once as <span className="font-medium text-[#111827]">Was Helpful (+1 pt)</span> or{' '}
              <span className="font-medium text-[#10B981]">Improved My Work (+2 pts)</span>.
            </li>
          </ol>

          <div className="border-t border-[#E5E7EB] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] mb-2.5">
              Per-Craft Level Thresholds
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-[#F3F4F6] border border-[#E5E7EB]">
                <div className="font-semibold text-[#4B5563]">New</div>
                <div className="text-[#6B7280] mt-0.5 tabular-nums">0 points</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#E0F2FE] border border-[#BAE6FD]">
                <div className="font-semibold text-[#0369A1]">Rising</div>
                <div className="text-[#0369A1]/85 mt-0.5 tabular-nums">2+ pts · 2 creators</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F3E8FF] border border-[#E9D5FF]">
                <div className="font-semibold text-[#7E22CE]">Trusted</div>
                <div className="text-[#7E22CE]/85 mt-0.5 tabular-nums">5+ pts · 2 creators</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FEF3C7] border border-[#FDE68A]">
                <div className="font-semibold text-[#B45309]">Expert</div>
                <div className="text-[#B45309]/85 mt-0.5 tabular-nums">15+ pts · 2 creators</div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-4 py-3.5 sm:px-6 border-t border-[#E5E7EB] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-sm font-semibold text-white bg-[#4F46E5] rounded-full hover:bg-[#4338CA] cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
