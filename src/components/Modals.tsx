import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Code2,
  FileText,
  ImagePlus,
  LogOut,
  Sparkles,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { CRAFTS, Craft, Feedback, Project, ReviewerSuggestion, User } from '../types';
import {
  computeReviewerAchievements,
  computeReviewerSummary,
} from '../utils/reputation';
import { api } from '../api';
import { CraftTag, LevelBadge } from './CraftTag';
import { PasswordInput } from './PasswordInput';
import { checkImageFile, uploadImage } from '../utils/imageUpload';

export type AuthTab = 'login' | 'signup';
/** Where the auth modal opens: a tab, or the "Forgot password?" panel. */
export type AuthEntry = AuthTab | 'forgot';

interface AuthModalProps {
  currentUser: User | null;
  initialTab?: AuthEntry;
  onLogin: (payload: { email: string; password: string }) => Promise<void>;
  onSignup: (payload: {
    name: string;
    email: string;
    password: string;
    role: string;
    bio: string;
    primaryCraft: Craft;
  }) => Promise<void>;
  /** Asks for a reset link; resolves with the server's (always identical) message. */
  onForgotPassword: (email: string) => Promise<string>;
  onSignOut: () => void;
  onClose: () => void;
}

export const MIN_PASSWORD_LENGTH = 8;

const INPUT_CLASS =
  'w-full px-4 py-2.5 rounded-full bg-[#F5E9C8]/55 border border-[#DFCE9F] text-sm text-[#111111] placeholder:text-[#7B7058] focus:bg-white focus:outline-none focus:border-[#111111]';

export function AuthModal({
  currentUser,
  initialTab = 'login',
  onLogin,
  onSignup,
  onForgotPassword,
  onSignOut,
  onClose,
}: AuthModalProps) {
  const [tab, setTab] = useState<AuthTab>(initialTab === 'forgot' ? 'login' : initialTab);
  const [forgot, setForgot] = useState(initialTab === 'forgot');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('');
  const [primaryCraft, setPrimaryCraft] = useState<Craft>('UI/UX');
  const [bio, setBio] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function switchTab(next: AuthTab) {
    setTab(next);
    setError('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (tab === 'signup' && !name.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!cleanEmail) {
      setError('Please enter your email.');
      return;
    }
    if (tab === 'signup' && password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      if (tab === 'login') {
        await onLogin({ email: cleanEmail, password });
      } else {
        await onSignup({
          name: name.trim(),
          email: cleanEmail,
          password,
          role,
          bio,
          primaryCraft,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#171511]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-[#FBF5E3] rounded-t-[28px] sm:rounded-[28px] max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden border border-[#DFCE9F]">
        <div className="px-5 py-4 sm:px-6 border-b border-[#E2D4AE] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2
              id="auth-modal-title"
              className="font-display text-lg sm:text-xl font-medium text-[#111111] tracking-tight"
            >
              {currentUser
                ? 'Your account'
                : forgot
                ? 'Reset your password'
                : tab === 'login'
                ? 'Log in to Show Your Work'
                : 'Create your account'}
            </h2>
            <p className="text-xs sm:text-sm text-[#5E543E] mt-1">
              {forgot && !currentUser
                ? "Enter your account email and we'll send you a link to choose a new password."
                : 'Sign in to post projects, leave structured critique, or mark helpful feedback.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full bg-[#EADCB8] hover:bg-[#DFCE9F] text-[#111111] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          {currentUser ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl border border-[#111111] bg-[#EFE3C2]/75 flex items-center gap-3">
                <span
                  className="w-10 h-10 rounded-full border border-[#DFCE9F] flex items-center justify-center text-sm font-bold shrink-0"
                  style={{
                    backgroundColor: currentUser.avatarBg,
                    color: currentUser.avatarText,
                  }}
                >
                  {currentUser.avatarInitials}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#111111] text-sm truncate">
                      {currentUser.name}
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-[#2E6F4E] shrink-0" strokeWidth={2} aria-hidden="true" />
                  </div>
                  <p className="text-xs text-[#5E543E] truncate">
                    {currentUser.email || `${currentUser.role} · ${currentUser.primaryCraft}`}
                  </p>
                </div>
              </div>
              <div className="pt-3 border-t border-[#E2D4AE] flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onSignOut();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#A94438] hover:bg-[#A94438]/10 px-4 py-2 rounded-full cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4" strokeWidth={2} />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          ) : forgot ? (
            <ForgotPasswordForm
              initialEmail={email}
              onSubmit={onForgotPassword}
              onBack={() => {
                setForgot(false);
                setError('');
              }}
            />
          ) : (
            <>
              <div className="flex items-center gap-1 p-1 bg-[#EFE3C2] border border-[#DFCE9F] rounded-full mb-5">
                {(['login', 'signup'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => switchTab(t)}
                    className={`flex-1 py-2 px-3 text-xs sm:text-sm font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                      tab === t
                        ? 'bg-[#FBF5E3] text-[#111111] border border-[#DFCE9F]'
                        : 'text-[#5E543E] hover:text-[#111111]'
                    }`}
                  >
                    {t === 'login' ? 'Log In' : 'Sign Up'}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {tab === 'signup' && (
                  <div>
                    <label htmlFor="auth-name" className="block text-sm font-medium text-[#111111] mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Jordan Park"
                      autoComplete="name"
                      className={INPUT_CLASS}
                      required
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-email" className="block text-sm font-medium text-[#111111] mb-1.5">
                      Email
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      autoComplete="email"
                      className={INPUT_CLASS}
                      required
                    />
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between gap-2 mb-1.5">
                      <label htmlFor="auth-password" className="block text-sm font-medium text-[#111111]">
                        Password
                      </label>
                      {tab === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setForgot(true);
                            setError('');
                          }}
                          className="text-xs font-medium text-[#111111] underline underline-offset-4 hover:opacity-75 cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <PasswordInput
                      id="auth-password"
                      value={password}
                      onChange={setPassword}
                      placeholder={tab === 'signup' ? `At least ${MIN_PASSWORD_LENGTH} characters` : ''}
                      autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                {tab === 'signup' && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="auth-role" className="block text-sm font-medium text-[#111111] mb-1.5">
                          Role
                        </label>
                        <input
                          id="auth-role"
                          type="text"
                          value={role}
                          onChange={(e) => setRole(e.target.value)}
                          placeholder="e.g., Product Designer"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label htmlFor="auth-craft" className="block text-sm font-medium text-[#111111] mb-1.5">
                          Primary Craft
                        </label>
                        <select
                          id="auth-craft"
                          value={primaryCraft}
                          onChange={(e) => setPrimaryCraft(e.target.value as Craft)}
                          className="w-full px-4 py-2.5 rounded-full bg-[#F5E9C8]/55 border border-[#DFCE9F] text-sm text-[#111111] focus:bg-white focus:outline-none focus:border-[#111111]"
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
                      <label htmlFor="auth-bio" className="block text-sm font-medium text-[#111111] mb-1.5">
                        Short Bio
                      </label>
                      <textarea
                        id="auth-bio"
                        rows={2}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder="What do you design, write, or build?"
                        className="w-full px-4 py-3 rounded-2xl bg-[#F5E9C8]/55 border border-[#DFCE9F] text-sm text-[#111111] placeholder:text-[#7B7058] focus:bg-white focus:outline-none focus:border-[#111111] resize-none"
                      />
                    </div>
                  </>
                )}

                {error && (
                  <p role="alert" className="text-sm text-[#A94438]">
                    {error}
                  </p>
                )}

                <div className="flex items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => switchTab(tab === 'login' ? 'signup' : 'login')}
                    className="text-xs sm:text-sm font-medium text-[#111111] underline underline-offset-4 hover:opacity-75 cursor-pointer"
                  >
                    {tab === 'login' ? 'New here? Sign up' : 'Have an account? Log in'}
                  </button>
                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 text-sm font-medium text-[#5E543E] hover:text-[#111111] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-6 py-2.5 text-sm font-medium text-white bg-[#111111] rounded-full hover:bg-[#2A261E] disabled:opacity-50 cursor-pointer transition-colors"
                    >
                      {submitting
                        ? tab === 'login'
                          ? 'Logging in...'
                          : 'Creating...'
                        : tab === 'login'
                        ? 'Log In'
                        : 'Create Account'}
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Asks for a reset link. Shows the same message whether or not the email has an account. */
function ForgotPasswordForm({
  initialEmail,
  onSubmit,
  onBack,
}: {
  initialEmail: string;
  onSubmit: (email: string) => Promise<string>;
  onBack: () => void;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sentMessage, setSentMessage] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your email.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      setSentMessage(await onSubmit(cleanEmail));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send a reset link.');
    } finally {
      setSubmitting(false);
    }
  }

  if (sentMessage) {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="p-3.5 rounded-2xl border border-[#C2D6C3] bg-[#DCE8DC] text-sm text-[#1B4D32] flex gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{sentMessage}</span>
        </div>
        <p className="text-xs text-[#7B7058]">
          No email after a few minutes? Check your spam folder, or ask for a new link.
        </p>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onBack}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#111111] rounded-full hover:bg-[#2A261E] cursor-pointer"
          >
            Back to log in
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="forgot-email" className="block text-sm font-medium text-[#111111] mb-1.5">
          Email
        </label>
        <input
          id="forgot-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@domain.com"
          autoComplete="email"
          className={INPUT_CLASS}
          required
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-[#A94438]">
          {error}
        </p>
      )}

      <div className="flex items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="text-xs sm:text-sm font-medium text-[#111111] underline underline-offset-4 hover:opacity-75 cursor-pointer"
        >
          Back to log in
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#111111] rounded-full hover:bg-[#2A261E] disabled:opacity-50 cursor-pointer"
        >
          {submitting ? 'Sending...' : 'Send reset link'}
        </button>
      </div>
    </form>
  );
}

const SAMPLE_SHOWCASES: { craft: Craft; label: string; url: string }[] = [
  {
    craft: 'UI/UX',
    label: 'SaaS Checkout UI',
    url: '/images/project_fintech_checkout_1795847834899.jpg',
  },
  {
    craft: 'Product Writing',
    label: 'Editorial Guide',
    url: '/images/project_editorial_handbook_1795847835017.jpg',
  },
  {
    craft: 'Frontend Dev',
    label: 'Analytics Dashboard',
    url: '/images/project_climate_dashboard_1795847835948.jpg',
  },
  {
    craft: 'Brand Design',
    label: 'Brand Stationery',
    url: '/images/project_botanical_brand_1795847835856.jpg',
  },
  {
    craft: 'Illustration',
    label: 'Mobile Reading App',
    url: '/images/project_mobile_habit_1795847836475.jpg',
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
      'Is the main action obvious?',
    contextLabel: 'User Flow, Screen Goals & Constraints',
    contextPlaceholder:
      'Explain who uses this screen, what task they are trying to complete, and any layout constraints.',
    visualLabel: 'Screen Mockup or Interface Image',
    linkLabel: 'Figma or Prototype Link (Optional)',
    linkPlaceholder: 'Figma or prototype link (optional)',
  },
  'Product Writing': {
    titlePlaceholder: 'e.g., Billing Failure Microcopy & Help Doc',
    questionLabel: 'Specific Editorial Question for Reviewers',
    questionPlaceholder:
      'Does this copy explain the next step clearly?',
    contextLabel: 'Reader Audience, Tone & Goals',
    contextPlaceholder:
      'Describe who is reading this copy, what action they need to take, and the tone you aimed for.',
    visualLabel: 'Optional Cover Image or Layout Screenshot',
    linkLabel: 'Google Doc, Notion, or Published Article Link (Optional)',
    linkPlaceholder: 'Google Doc, Notion, or article URL (optional)',
  },
  'Frontend Dev': {
    titlePlaceholder: 'e.g., Keyboard-Accessible Data Table',
    questionLabel: 'Specific Engineering Question for Reviewers',
    questionPlaceholder:
      'Does this state hook handle edge cases cleanly?',
    contextLabel: 'Architecture, Stack & Trade-offs',
    contextPlaceholder:
      'Share your stack, performance or accessibility constraints, and trade-offs you considered.',
    visualLabel: 'Optional UI Screenshot',
    linkLabel: 'GitHub Repository or Live Demo URL',
    linkPlaceholder: 'https://github.com/username/repo',
  },
  'Brand Design': {
    titlePlaceholder: 'e.g., Botanical Packaging & Stationery Suite',
    questionLabel: 'Specific Brand & Visual Question for Reviewers',
    questionPlaceholder:
      'Does the mark feel distinct and legible at small sizes?',
    contextLabel: 'Brand Positioning & Material Context',
    contextPlaceholder:
      'Describe the brand positioning, target customer, and where this identity will appear.',
    visualLabel: 'Identity Board or Packaging Image',
    linkLabel: 'Brand Guidelines or Case Study Link (Optional)',
    linkPlaceholder: 'Brand guidelines or case study URL (optional)',
  },
  Illustration: {
    titlePlaceholder: 'e.g., Spot Illustration Series for Empty States',
    questionLabel: 'Specific Composition & Style Question for Reviewers',
    questionPlaceholder:
      'Does the focal character read clearly at card size?',
    contextLabel: 'Creative Brief, Medium & Mood',
    contextPlaceholder:
      'Share where this artwork lives, the mood you aimed to convey, and palette choices.',
    visualLabel: 'Artwork Image',
    linkLabel: 'Full-Resolution Gallery Link (Optional)',
    linkPlaceholder: 'Full-resolution gallery URL (optional)',
  },
};

interface PostProjectModalProps {
  currentUser: User;
  users: User[];
  projects?: Project[];
  feedback?: Feedback[];
  onCreateProject: (payload: {
    title: string;
    craft: Craft;
    imageUrl?: string;
    liveUrl?: string;
    codeSnippet?: string;
    writingExcerpt?: string;
    description: string;
    pinnedQuestion: string;
    taggedReviewerIds?: string[];
  }) => Promise<Project>;
  onCreated: (project: Project) => void;
  onClose: () => void;
}

export function PostProjectModal({
  currentUser,
  users,
  projects = [],
  feedback = [],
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
  // A picked file is uploaded on submit; until then it is shown from a local preview URL.
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [writingExcerpt, setWritingExcerpt] = useState('');
  const [description, setDescription] = useState('');
  const [pinnedQuestion, setPinnedQuestion] = useState('');
  const [taggedReviewerIds, setTaggedReviewerIds] = useState<string[]>([]);

  // AI description helper state
  const [improvingDesc, setImprovingDesc] = useState(false);
  const [descSuggestion, setDescSuggestion] = useState<{
    improvedDescription: string;
    tips: string[];
  } | null>(null);
  const [descAiError, setDescAiError] = useState('');

  // AI reviewer suggestion state
  const [suggestingReviewers, setSuggestingReviewers] = useState(false);
  const [reviewerSuggestions, setReviewerSuggestions] = useState<ReviewerSuggestion[]>([]);
  const [reviewerAiError, setReviewerAiError] = useState('');
  const [inspectedUserId, setInspectedUserId] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isVisualCraft = VISUAL_CRAFTS.includes(craft);
  const craftPrompts = CRAFT_POST_PROMPTS[craft];
  const trimmedTitle = title.trim();
  const dynamicQuestionLabel = trimmedTitle
    ? `${craftPrompts.questionLabel} about “${trimmedTitle}”`
    : craftPrompts.questionLabel;
  const peerUsers = users.filter((u) => u.id !== currentUser.id);
  const userMap = new Map(users.map((u) => [u.id, u]));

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

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  /** Replaces the picked file (or clears it with null). */
  function choosePendingFile(file: File | null) {
    setPendingFile(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : '');
  }

  /** Sets a typed or sample image URL, dropping any picked file. */
  function chooseImageUrl(url: string) {
    choosePendingFile(null);
    setImageUrl(url);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const problem = checkImageFile(file);
    if (problem) {
      setError(problem);
      return;
    }
    choosePendingFile(file);
    setImageUrl('');
    setHasCustomImage(true);
    setShowOptionalImage(true);
    setError('');
  }

  function toggleTaggedReviewer(userId: string) {
    setTaggedReviewerIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : prev.length < 5
        ? [...prev, userId]
        : prev
    );
  }

  async function handleImproveDescription() {
    if (description.trim().length < 8) {
      setDescAiError('Write a brief draft description first.');
      return;
    }
    setImprovingDesc(true);
    setDescAiError('');
    try {
      const data = await api<{ improvedDescription: string; tips?: string[] }>(
        '/api/ai/improve-description',
        { body: { title, craft, description, pinnedQuestion } }
      );
      setDescSuggestion({
        improvedDescription: data.improvedDescription,
        tips: data.tips || [],
      });
    } catch (err) {
      setDescAiError(
        err instanceof Error ? err.message : 'Unable to reach AI assistant.'
      );
    } finally {
      setImprovingDesc(false);
    }
  }

  async function handleSuggestReviewers() {
    if (!description.trim() && !pinnedQuestion.trim()) {
      setReviewerAiError('Add a description or feedback question first.');
      return;
    }
    setSuggestingReviewers(true);
    setReviewerAiError('');
    try {
      const data = await api<{ suggestions?: ReviewerSuggestion[] }>(
        '/api/ai/suggest-reviewers',
        { body: { title, craft, description, pinnedQuestion } }
      );
      setReviewerSuggestions(data.suggestions || []);
    } catch (err) {
      setReviewerAiError(
        err instanceof Error ? err.message : 'Unable to reach AI assistant.'
      );
    } finally {
      setSuggestingReviewers(false);
    }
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
      // Upload the picked image first; only its URL is sent with the project.
      const finalImageUrl = pendingFile ? await uploadImage(pendingFile) : imageUrl.trim();
      const created = await onCreateProject({
        title,
        craft,
        imageUrl: finalImageUrl || undefined,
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
        taggedReviewerIds:
          taggedReviewerIds.length > 0 ? taggedReviewerIds : undefined,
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#171511]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-modal-title"
    >
      <div className="bg-[#FBF5E3] rounded-t-[28px] sm:rounded-[28px] max-w-xl w-full max-h-[92dvh] flex flex-col overflow-hidden border border-[#DFCE9F]">
        {/* Sticky Modal Header */}
        <div className="px-5 py-4 sm:px-6 border-b border-[#E2D4AE] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="post-modal-title"
              className="font-display text-lg sm:text-xl font-medium text-[#111111] tracking-tight"
            >
              Show Your Finished Work
            </h2>
            <p className="text-xs sm:text-sm text-[#5E543E] mt-1">
              Fields adapt to {craft}. Pin one concrete question for reviewers.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full bg-[#EADCB8] hover:bg-[#DFCE9F] text-[#111111] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          id="post-project-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-5 min-w-0"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2 min-w-0">
              <label
                htmlFor="proj-title"
                className="block text-sm font-medium text-[#111111] mb-1.5"
              >
                Project Title
              </label>
              <input
                id="proj-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={craftPrompts.titlePlaceholder}
                className="w-full px-4 py-2.5 rounded-full bg-[#F5E9C8]/55 border border-[#DFCE9F] text-sm text-[#111111] placeholder:text-[#7B7058] focus:bg-white focus:outline-none focus:border-[#111111]"
                required
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="proj-craft"
                className="block text-sm font-medium text-[#111111] mb-1.5"
              >
                Craft Category
              </label>
              <select
                id="proj-craft"
                value={craft}
                onChange={(e) => handleCraftChange(e.target.value as Craft)}
                className="w-full px-4 py-2.5 rounded-full bg-[#F5E9C8]/55 border border-[#DFCE9F] text-sm text-[#111111] focus:bg-white focus:outline-none focus:border-[#111111]"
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
              className="block text-sm font-medium text-[#111111] mb-1.5"
            >
              {dynamicQuestionLabel}
            </label>
            <input
              id="proj-question"
              type="text"
              value={pinnedQuestion}
              onChange={(e) => setPinnedQuestion(e.target.value)}
              placeholder={craftPrompts.questionPlaceholder}
              className="w-full px-4 py-2.5 rounded-full bg-[#F5E9C8]/55 border border-[#DFCE9F] text-sm text-[#111111] placeholder:text-[#7B7058] focus:bg-white focus:outline-none focus:border-[#111111]"
              required
            />
          </div>

          {/* Craft-Specific Primary Artifact */}
          {craft === 'Frontend Dev' && (
            <div className="space-y-3.5 p-4 rounded-2xl bg-[#EFE3C2]/65 border border-[#DFCE9F]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#111111]">
                <Code2 className="w-4 h-4 text-[#5E543E]" strokeWidth={2} aria-hidden="true" />
                <span>Code &amp; Repository Details</span>
              </div>

              <div>
                <label
                  htmlFor="proj-link-dev"
                  className="block text-sm font-medium text-[#111111] mb-1.5"
                >
                  {craftPrompts.linkLabel}
                </label>
                <input
                  id="proj-link-dev"
                  type="url"
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  placeholder={craftPrompts.linkPlaceholder}
                  className="w-full px-4 py-2.5 rounded-full bg-[#FBF5E3] border border-[#DFCE9F] text-sm text-[#111111] placeholder:text-[#7B7058] focus:bg-white focus:outline-none focus:border-[#111111]"
                />
              </div>

              <div>
                <label
                  htmlFor="proj-code"
                  className="block text-sm font-medium text-[#111111] mb-1.5"
                >
                  Code Snippet to Review (Optional)
                </label>
                <textarea
                  id="proj-code"
                  rows={4}
                  value={codeSnippet}
                  onChange={(e) => setCodeSnippet(e.target.value)}
                  placeholder="Paste the component, hook, or function you want critiqued..."
                  className="w-full px-4 py-3 rounded-2xl bg-[#FBF5E3] border border-[#DFCE9F] font-mono text-xs text-[#111111] placeholder:text-[#7B7058] focus:bg-white focus:outline-none focus:border-[#111111] resize-y"
                />
              </div>
            </div>
          )}

          {craft === 'Product Writing' && (
            <div className="space-y-3.5 p-4 rounded-2xl bg-[#EFE3C2]/65 border border-[#DFCE9F]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#111111]">
                <FileText className="w-4 h-4 text-[#5E543E]" strokeWidth={2} aria-hidden="true" />
                <span>Copy &amp; Writeup</span>
              </div>

              <div>
                <label
                  htmlFor="proj-writing"
                  className="block text-sm font-medium text-[#111111] mb-1.5"
                >
                  Writeup / Copy Excerpt
                </label>
                <textarea
                  id="proj-writing"
                  rows={4}
                  value={writingExcerpt}
                  onChange={(e) => setWritingExcerpt(e.target.value)}
                  placeholder="Paste the headline, microcopy, error message, or section you want reviewers to read..."
                  className="w-full px-4 py-3 rounded-2xl bg-[#FBF5E3] border border-[#DFCE9F] text-sm text-[#111111] placeholder:text-[#7B7058] focus:bg-white focus:outline-none focus:border-[#111111] resize-y"
                />
              </div>

              <div>
                <label
                  htmlFor="proj-link-write"
                  className="block text-sm font-medium text-[#111111] mb-1.5"
                >
                  {craftPrompts.linkLabel}
                </label>
                <input
                  id="proj-link-write"
                  type="url"
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  placeholder={craftPrompts.linkPlaceholder}
                  className="w-full px-4 py-2.5 rounded-full bg-[#FBF5E3] border border-[#DFCE9F] text-sm text-[#111111] placeholder:text-[#7B7058] focus:bg-white focus:outline-none focus:border-[#111111]"
                />
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="proj-desc"
                className="block text-sm font-medium text-[#111111]"
              >
                {craftPrompts.contextLabel}
              </label>
              <button
                type="button"
                disabled={improvingDesc}
                onClick={handleImproveDescription}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#5E543E] hover:text-[#111111] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{improvingDesc ? 'Improving...' : 'Improve with AI'}</span>
              </button>
            </div>
            <textarea
              id="proj-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={craftPrompts.contextPlaceholder}
              className="w-full px-4 py-3 rounded-2xl bg-[#F5E9C8]/55 border border-[#DFCE9F] text-sm text-[#111111] placeholder:text-[#7B7058] focus:bg-white focus:outline-none focus:border-[#111111] resize-none"
              required
            />

            {descAiError && (
              <p className="text-xs text-[#A94438]">{descAiError}</p>
            )}

            {descSuggestion && (
              <div className="bg-[#EFE3C2]/80 border-l-2 border-[#D96B43] p-3.5 space-y-2 rounded-r-2xl">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8C3B1E]">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Suggested Improvement</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setDescSuggestion(null)}
                    className="text-xs text-[#7B7058] hover:text-[#111111] cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
                <p className="text-xs sm:text-[13px] text-[#111111] leading-relaxed">
                  {descSuggestion.improvedDescription}
                </p>
                {descSuggestion.tips.length > 0 && (
                  <ul className="space-y-1 text-xs text-[#5E543E] list-disc pl-4">
                    {descSuggestion.tips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                )}
                <div className="flex items-center gap-4 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => {
                      setDescription(descSuggestion.improvedDescription);
                      setDescSuggestion(null);
                    }}
                    className="text-[#111111] underline underline-offset-4 hover:text-[#2E6F4E] cursor-pointer"
                  >
                    Apply Suggestion
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Clean Tag & AI Suggest Reviewers Section */}
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-[#111111]">
                Tag Reviewers (Optional)
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                {peerUsers.length > 0 && (
                  <select
                    aria-label="Tag a reviewer manually"
                    value=""
                    onChange={(e) => {
                      if (e.target.value) toggleTaggedReviewer(e.target.value);
                    }}
                    className="text-xs text-[#3F392C] bg-[#EFE3C2] border border-[#DFCE9F] rounded-full px-3 py-1.5 focus:outline-none focus:border-[#111111]"
                  >
                    <option value="">+ Tag someone</option>
                    {peerUsers
                      .filter((u) => !taggedReviewerIds.includes(u.id))
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.primaryCraft})
                        </option>
                      ))}
                  </select>
                )}
                <button
                  type="button"
                  disabled={suggestingReviewers}
                  onClick={handleSuggestReviewers}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#111111] hover:text-[#5E543E] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {suggestingReviewers ? 'Matching...' : 'Suggest top reviewers'}
                  </span>
                </button>
              </div>
            </div>

            {taggedReviewerIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {taggedReviewerIds.map((uid) => {
                  const u = userMap.get(uid);
                  if (!u) return null;
                  return (
                    <button
                      key={uid}
                      type="button"
                      onClick={() => toggleTaggedReviewer(uid)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFE3C2] border border-[#111111] text-[#111111] text-xs font-medium hover:bg-[#DFCE9F] cursor-pointer"
                    >
                      <span>@{u.name}</span>
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            )}

            {reviewerAiError && (
              <p className="text-xs text-[#A94438]">{reviewerAiError}</p>
            )}

            {reviewerSuggestions.length > 0 && (
              <div className="rounded-2xl bg-[#EFE3C2]/65 border border-[#DFCE9F] divide-y divide-[#DFCE9F]">
                {reviewerSuggestions.map((sug) => {
                  const u = userMap.get(sug.userId);
                  if (!u) return null;
                  const isTagged = taggedReviewerIds.includes(u.id);
                  const isInspecting = inspectedUserId === u.id;
                  const reviewerSummary = isInspecting
                    ? computeReviewerSummary(u.id, u.primaryCraft, projects, feedback)
                    : null;
                  const earnedTitles = reviewerSummary
                    ? computeReviewerAchievements(reviewerSummary, u.name, 'third-person')
                        .filter((a) => a.unlocked)
                        .map((a) => a.badgeLabel || a.title)
                    : [];

                  return (
                    <div key={u.id} className="p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span
                            className="w-8 h-8 rounded-full border border-[#DFCE9F] flex items-center justify-center text-xs font-bold shrink-0 mt-0.5"
                            style={{
                              backgroundColor: u.avatarBg,
                              color: u.avatarText,
                            }}
                          >
                            {u.avatarInitials}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setInspectedUserId(isInspecting ? null : u.id)
                                }
                                className="text-xs font-semibold text-[#111111] hover:underline underline-offset-2 cursor-pointer"
                              >
                                {u.name}
                              </button>
                              <LevelBadge level={sug.level} />
                              <button
                                type="button"
                                onClick={() =>
                                  setInspectedUserId(isInspecting ? null : u.id)
                                }
                                className="text-[11px] font-medium text-[#5E543E] underline underline-offset-2 hover:text-[#111111] cursor-pointer"
                              >
                                {isInspecting ? 'Hide profile' : 'View profile'}
                              </button>
                            </div>
                            <p className="text-xs text-[#5E543E] mt-0.5 leading-snug">
                              {sug.reason}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleTaggedReviewer(u.id)}
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium shrink-0 cursor-pointer transition-colors ${
                              isTagged
                                ? 'bg-[#2E6F4E] text-white'
                                : 'bg-[#FBF5E3] border border-[#DFCE9F] text-[#111111] hover:border-[#111111]'
                            }`}
                        >
                          {isTagged ? (
                            <>
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>Tagged</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="w-3 h-3" aria-hidden="true" />
                              <span>Tag</span>
                            </>
                          )}
                        </button>
                      </div>

                      {isInspecting && reviewerSummary && (
                        <div className="pt-2 border-t border-[#DFCE9F] space-y-1 text-xs text-[#5E543E]">
                          <div className="text-[#5E543E]">
                            <span className="font-semibold text-[#111111]">{u.role}</span>
                            {' · '}
                            {u.primaryCraft}
                            {' · '}
                            <span className="font-mono tabular-nums">
                              {reviewerSummary.totalPoints} pts
                            </span>
                            {' · '}
                            <span className="tabular-nums">
                              {reviewerSummary.uniqueCreatorsHelped}{' '}
                              {reviewerSummary.uniqueCreatorsHelped === 1
                                ? 'person helped'
                                : 'people helped'}
                            </span>
                          </div>
                          <p className="text-[#3F392C] leading-relaxed">{u.bio}</p>
                          {earnedTitles.length > 0 && (
                            <p className="text-[11px]">
                              <span className="font-semibold text-[#111111]">Badges: </span>
                              {earnedTitles.join(' · ')}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Visual Upload / Optional Image Section */}
          {!isVisualCraft && !showOptionalImage ? (
            <button
              type="button"
              onClick={() => setShowOptionalImage(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] underline underline-offset-4 hover:opacity-75 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add optional screenshot or cover image</span>
            </button>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-[#111111]">
                  {craftPrompts.visualLabel}
                </span>
                <div className="flex items-center gap-2">
                  {!isVisualCraft && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowOptionalImage(false);
                        chooseImageUrl('');
                        setHasCustomImage(false);
                      }}
                      className="text-xs text-[#5E543E] hover:text-[#111111] cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111111] bg-[#FBF5E3] border border-[#DFCE9F] hover:border-[#111111] cursor-pointer px-3 py-1 rounded-full transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-start">
                <div className="sm:col-span-2 aspect-[4/3] rounded-2xl overflow-hidden bg-[#EADEC0] border border-[#DFCE9F]">
                  {previewUrl || imageUrl ? (
                    <img
                      src={previewUrl || imageUrl}
                      alt="Project preview"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#7B7058]">
                      <ImagePlus className="w-6 h-6" />
                    </div>
                  )}
                </div>
                <div className="sm:col-span-3 space-y-2.5 min-w-0">
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => {
                      chooseImageUrl(e.target.value);
                      setHasCustomImage(true);
                    }}
                    placeholder={
                      pendingFile
                        ? `${pendingFile.name} (uploads when you post)`
                        : 'Paste an https:// image URL or pick a sample'
                    }
                    className="w-full px-3.5 py-2 rounded-full border border-[#DFCE9F] bg-[#FBF5E3] text-xs text-[#111111] placeholder:text-[#7B7058] focus:bg-white focus:outline-none focus:border-[#111111]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {SAMPLE_SHOWCASES.map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        onClick={() => {
                          chooseImageUrl(sample.url);
                          setHasCustomImage(true);
                        }}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                          !pendingFile && imageUrl === sample.url
                            ? 'bg-[#111111] text-white'
                            : 'bg-[#FBF5E3] border border-[#DFCE9F] text-[#5E543E] hover:text-[#111111] hover:border-[#111111]'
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
                      className="w-full px-3.5 py-2 rounded-full border border-[#DFCE9F] bg-[#FBF5E3] text-xs text-[#111111] placeholder:text-[#7B7058] focus:bg-white focus:outline-none focus:border-[#111111]"
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          {error && <p className="text-sm text-[#A94438]">{error}</p>}
        </form>

        {/* Responsive Modal Footer */}
        <div className="px-5 py-4 sm:px-6 border-t border-[#E2D4AE] bg-[#FBF5E3] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-[#7B7058]">
            <span>Posting in</span>
            <CraftTag craft={craft} />
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#5E543E] hover:text-[#111111] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="post-project-form"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#111111] rounded-full hover:bg-[#2A261E] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {submitting ? (pendingFile ? 'Uploading image...' : 'Publishing...') : 'Publish Project'}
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#171511]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-modal-title"
    >
      <div className="bg-[#FBF5E3] rounded-t-[28px] sm:rounded-[28px] max-w-xl w-full max-h-[90dvh] flex flex-col overflow-hidden border border-[#DFCE9F]">
        <div className="px-5 py-4 sm:px-6 border-b border-[#E2D4AE] flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2
              id="how-modal-title"
              className="font-display text-lg sm:text-xl font-medium text-[#111111] tracking-tight"
            >
              How Show Your Work Rewards Usefulness
            </h2>
            <p className="text-xs sm:text-sm text-[#5E543E] mt-1">
              No likes, no follower counts, no popularity contests—only honest critique.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full bg-[#EADCB8] hover:bg-[#DFCE9F] text-[#111111] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          <ol className="space-y-3 text-sm text-[#3F392C] mb-6">
            <li className="p-4 rounded-2xl bg-[#EFE3C2]/65 border border-[#DFCE9F]">
              <span className="font-semibold text-[#111111]">1. Post with a question.</span>{' '}
              Creators publish finished work publicly and pin one concrete question they want answered.
            </li>
            <li className="p-4 rounded-2xl bg-[#EFE3C2]/65 border border-[#DFCE9F]">
              <span className="font-semibold text-[#111111]">2. Leave structured feedback.</span>{' '}
              Reviewers answer what works, what to change, and can drop numbered pins directly onto design images.
            </li>
            <li className="p-4 rounded-2xl bg-[#EFE3C2]/65 border border-[#DFCE9F]">
              <span className="font-semibold text-[#111111]">3. Only the creator marks utility.</span>{' '}
              Creators mark helpful reviews once as <span className="font-semibold text-[#111111]">Was Helpful (+1 pt)</span> or{' '}
              <span className="font-semibold text-[#1B4D32]">Improved My Work (+2 pts)</span>.
            </li>
          </ol>

          <div className="border-t border-[#E2D4AE] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7B7058] mb-2.5">
              Per-Craft Level Thresholds
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-[#E8DCBA] border border-[#D8C9A2]">
                <div className="font-semibold text-[#4A4231]">New</div>
                <div className="text-[#5E543E] mt-0.5 tabular-nums font-mono">0 points</div>
              </div>
              <div className="p-3 rounded-2xl bg-[#DFE8EE] border border-[#C7D6E0]">
                <div className="font-semibold text-[#1E3A5F]">Rising</div>
                <div className="text-[#1E3A5F] mt-0.5 tabular-nums font-mono">2+ pts · 2 creators</div>
              </div>
              <div className="p-3 rounded-2xl bg-[#E7DDF0] border border-[#D4C3E3]">
                <div className="font-semibold text-[#542D78]">Trusted</div>
                <div className="text-[#542D78] mt-0.5 tabular-nums font-mono">5+ pts · 2 creators</div>
              </div>
              <div className="p-3 rounded-2xl bg-[#F4DFB0] border border-[#E5C98B]">
                <div className="font-semibold text-[#784708]">Expert</div>
                <div className="text-[#784708] mt-0.5 tabular-nums font-mono">15+ pts · 2 creators</div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-4 sm:px-6 border-t border-[#E2D4AE] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 text-sm font-medium text-white bg-[#111111] rounded-full hover:bg-[#2A261E] cursor-pointer transition-colors"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
