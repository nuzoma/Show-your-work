import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  AtSign,
  Check,
  Code2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Flag,
  MapPin,
  Maximize2,
  MessageCircleQuestion,
  Plus,
  RotateCcw,
  Sparkles,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import {
  CRAFT_THEME,
  Feedback,
  FeedbackMark,
  FeedbackPin,
  Project,
  ReviewerSuggestion,
  User,
} from '../types';
import { computeReviewerSummary, formatShortDate } from '../utils/reputation';
import { CraftTag, LevelBadge } from './CraftTag';

interface ProjectDetailProps {
  project: Project;
  users: User[];
  allProjects: Project[];
  allFeedback: Feedback[];
  currentUser: User | null;
  onBack: () => void;
  onOpenProfile: (userId: string) => void;
  onOpenAuthModal: () => void;
  onSubmitFeedback: (
    projectId: string,
    payload: {
      body: string;
      nextStep?: string;
      pin?: FeedbackPin;
      mentionedUserIds?: string[];
    }
  ) => Promise<void>;
  onMarkFeedback: (
    feedbackId: string,
    mark: FeedbackMark | null
  ) => Promise<void>;
  onToggleHide: (feedbackId: string, hidden: boolean) => Promise<void>;
  onReportFeedback: (feedbackId: string, reason: string) => Promise<void>;
  onPostUpdate: (
    projectId: string,
    payload: { imageUrl: string; note: string; linkedFeedbackId?: string }
  ) => Promise<void>;
  onUpdateDescription: (projectId: string, description: string) => Promise<void>;
  onTagReviewers: (projectId: string, reviewerIds: string[]) => Promise<void>;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderTextWithMentions(
  text: string,
  users: User[],
  onOpenProfile: (userId: string) => void
): React.ReactNode {
  if (!text || users.length === 0) return text;
  const sortedUsers = [...users]
    .filter((u) => u.name.trim().length > 0)
    .sort((a, b) => b.name.length - a.name.length);
  if (sortedUsers.length === 0) return text;

  const userByLowerName = new Map(
    sortedUsers.map((u) => [u.name.toLowerCase(), u])
  );
  const pattern = sortedUsers.map((u) => escapeRegExp(u.name)).join('|');
  const regex = new RegExp(`(@(?:${pattern}))(?=$|[\\s.,!?;:)])`, 'gi');

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const start = match.index;
    const prevChar = start > 0 ? text[start - 1] : '';
    if (prevChar && !/[\s(\["']/.test(prevChar)) {
      continue;
    }

    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start));
    }

    const rawMention = match[1];
    const matchedUser = userByLowerName.get(rawMention.slice(1).toLowerCase());
    if (matchedUser) {
      nodes.push(
        <button
          key={`${matchedUser.id}-${start}`}
          type="button"
          onClick={() => onOpenProfile(matchedUser.id)}
          className="text-[#4F46E5] font-medium hover:underline cursor-pointer"
        >
          @{matchedUser.name}
        </button>
      );
    } else {
      nodes.push(rawMention);
    }

    lastIndex = start + rawMention.length;
  }

  if (lastIndex === 0) return text;
  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function renderFeedbackBody(
  text: string,
  users: User[],
  onOpenProfile: (userId: string) => void
): React.ReactNode {
  const structuredMatch = text.match(
    /^(?:What works:\n([\s\S]*?))?(?:\n\n)?(?:What I'd change:\n([\s\S]*))?$/
  );
  if (
    structuredMatch &&
    (structuredMatch[1] !== undefined || structuredMatch[2] !== undefined) &&
    (text.startsWith('What works:\n') || text.startsWith("What I'd change:\n"))
  ) {
    const works = structuredMatch[1]?.trim();
    const change = structuredMatch[2]?.trim();
    return (
      <div className="space-y-2.5 text-sm text-[#111827] leading-relaxed">
        {works && (
          <div>
            <div className="text-xs font-semibold text-[#15803D] mb-0.5">
              What works
            </div>
            <p className="whitespace-pre-line break-words">
              {renderTextWithMentions(works, users, onOpenProfile)}
            </p>
          </div>
        )}
        {change && (
          <div>
            <div className="text-xs font-semibold text-[#4F46E5] mb-0.5">
              What I&rsquo;d change
            </div>
            <p className="whitespace-pre-line break-words">
              {renderTextWithMentions(change, users, onOpenProfile)}
            </p>
          </div>
        )}
      </div>
    );
  }
  return (
    <p className="text-sm text-[#111827] leading-relaxed whitespace-pre-line break-words">
      {renderTextWithMentions(text, users, onOpenProfile)}
    </p>
  );
}

export function ProjectDetail({
  project,
  users,
  allProjects,
  allFeedback,
  currentUser,
  onBack,
  onOpenProfile,
  onOpenAuthModal,
  onSubmitFeedback,
  onMarkFeedback,
  onToggleHide,
  onReportFeedback,
  onPostUpdate,
  onUpdateDescription,
  onTagReviewers,
}: ProjectDetailProps) {
  const [body, setBody] = useState('');
  const [whatWorks, setWhatWorks] = useState('');
  const [whatToChange, setWhatToChange] = useState('');
  const [activeMentionField, setActiveMentionField] = useState<'body' | 'works' | 'change'>('change');
  const [mentionedUserIds, setMentionedUserIds] = useState<string[]>([]);
  const [mentionMatch, setMentionMatch] = useState<{
    field: 'body' | 'works' | 'change';
    query: string;
    start: number;
    end: number;
  } | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);

  const [showNextStep, setShowNextStep] = useState(false);
  const [nextStep, setNextStep] = useState('');
  const [draftPin, setDraftPin] = useState<FeedbackPin | null>(null);
  const [showPins, setShowPins] = useState(true);
  const [activeFeedbackId, setActiveFeedbackId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [markingId, setMarkingId] = useState<string | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('Generic praise or off-topic');
  const [showHidden, setShowHidden] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  // P1 Progress Update state
  const [showUpdateForm, setShowUpdateForm] = useState(false);
  const [updateImageUrl, setUpdateImageUrl] = useState(project.imageUrl || '');
  const [updateNote, setUpdateNote] = useState('');
  const [linkedFeedbackId, setLinkedFeedbackId] = useState('');
  const [postingUpdate, setPostingUpdate] = useState(false);

  // AI Description Improvement state
  const [improvingDesc, setImprovingDesc] = useState(false);
  const [descSuggestion, setDescSuggestion] = useState<{
    improvedDescription: string;
    tips: string[];
  } | null>(null);
  const [descAiError, setDescAiError] = useState('');
  const [savingDesc, setSavingDesc] = useState(false);

  // AI Reviewer Suggestion & Tagging state
  const [suggestingReviewers, setSuggestingReviewers] = useState(false);
  const [reviewerSuggestions, setReviewerSuggestions] = useState<ReviewerSuggestion[]>([]);
  const [reviewerAiError, setReviewerAiError] = useState('');
  const [savingTags, setSavingTags] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const worksRef = useRef<HTMLTextAreaElement | null>(null);
  const changeRef = useRef<HTMLTextAreaElement | null>(null);
  const commentRefs = useRef<Record<string, HTMLElement | null>>({});

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const author = userMap.get(project.authorId);
  const isCreator = Boolean(currentUser && currentUser.id === project.authorId);

  const projectFeedback = useMemo(
    () => allFeedback.filter((f) => f.projectId === project.id),
    [allFeedback, project.id]
  );

  const visibleFeedback = useMemo(
    () => projectFeedback.filter((f) => !f.hidden || (isCreator && showHidden)),
    [projectFeedback, isCreator, showHidden]
  );

  const pinNumberMap = useMemo(() => {
    const pinned = [...projectFeedback]
      .filter((f) => !f.hidden && f.pin)
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    const map = new Map<string, number>();
    pinned.forEach((f, idx) => map.set(f.id, idx + 1));
    return map;
  }, [projectFeedback]);

  const pinnedItems = useMemo(
    () =>
      projectFeedback
        .filter((f) => !f.hidden && f.pin)
        .sort((a, b) => (pinNumberMap.get(a.id) || 0) - (pinNumberMap.get(b.id) || 0)),
    [projectFeedback, pinNumberMap]
  );

  const hiddenCount = useMemo(
    () => projectFeedback.filter((f) => f.hidden).length,
    [projectFeedback]
  );

  const unmarkedCount = useMemo(
    () =>
      projectFeedback.filter(
        (f) => !f.hidden && f.mark === null && f.reviewerId !== project.authorId
      ).length,
    [projectFeedback, project.authorId]
  );

  const markedFeedbackOptions = useMemo(
    () => projectFeedback.filter((f) => !f.hidden && f.mark !== null),
    [projectFeedback]
  );

  const reviewerSummaries = useMemo(() => {
    const map = new Map<
      string,
      ReturnType<typeof computeReviewerSummary>
    >();
    for (const u of users) {
      map.set(u.id, computeReviewerSummary(u.id, u.primaryCraft, allProjects, allFeedback));
    }
    return map;
  }, [users, allProjects, allFeedback]);

  function handleImageClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!showPins || isCreator) return;
    if (!currentUser) {
      onOpenAuthModal();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setDraftPin({ x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) });
    setActiveFeedbackId(null);
    setTimeout(() => {
      changeRef.current?.focus();
    }, 40);
  }

  function focusFeedbackCard(feedbackId: string) {
    setActiveFeedbackId(feedbackId);
    const el = commentRefs.current[feedbackId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  const mentionCandidates = useMemo(() => {
    if (!mentionMatch) return [];
    const q = mentionMatch.query.toLowerCase();
    return users
      .filter((u) => u.id !== currentUser?.id)
      .filter(
        (u) =>
          !q ||
          u.name.toLowerCase().includes(q) ||
          u.primaryCraft.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [mentionMatch, users, currentUser]);

  function detectMentionAtCursor(
    field: 'body' | 'works' | 'change',
    nextValue: string,
    cursorPos: number | null
  ) {
    setActiveMentionField(field);
    if (cursorPos === null) {
      setMentionMatch(null);
      return;
    }
    const beforeCursor = nextValue.slice(0, cursorPos);
    const match = beforeCursor.match(/(?:^|\s)@([^\s@]{0,28})$/);
    if (!match) {
      setMentionMatch(null);
      return;
    }
    const query = match[1] || '';
    const start = cursorPos - query.length - 1;
    setMentionMatch({ field, query, start, end: cursorPos });
    setMentionIndex(0);
  }

  function getFieldRef(field: 'body' | 'works' | 'change') {
    if (field === 'body') return textareaRef;
    if (field === 'works') return worksRef;
    return changeRef;
  }

  function insertMentionUser(user: User) {
    if (!mentionMatch) return;
    const field = mentionMatch.field;
    const currentValue =
      field === 'body' ? body : field === 'works' ? whatWorks : whatToChange;
    const before = currentValue.slice(0, mentionMatch.start);
    const after = currentValue.slice(mentionMatch.end);
    const token = `@${user.name} `;
    const nextValue = `${before}${token}${after.replace(/^\s+/, '')}`;
    if (field === 'body') setBody(nextValue);
    else if (field === 'works') setWhatWorks(nextValue);
    else setWhatToChange(nextValue);

    setMentionedUserIds((prev) =>
      prev.includes(user.id) ? prev : [...prev, user.id]
    );
    setMentionMatch(null);
    const nextCursor = before.length + token.length;
    const targetRef = getFieldRef(field);
    setTimeout(() => {
      if (targetRef.current) {
        targetRef.current.focus();
        targetRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    }, 10);
  }

  function triggerMentionPicker(fieldOverride?: 'body' | 'works' | 'change') {
    const field = fieldOverride || (isCreator ? 'body' : activeMentionField === 'works' ? 'works' : 'change');
    const targetRef = getFieldRef(field);
    const currentValue =
      field === 'body' ? body : field === 'works' ? whatWorks : whatToChange;
    const needsSpace = currentValue.length > 0 && !/\s$/.test(currentValue);
    const nextValue = `${currentValue}${needsSpace ? ' ' : ''}@`;
    if (field === 'body') setBody(nextValue);
    else if (field === 'works') setWhatWorks(nextValue);
    else setWhatToChange(nextValue);

    const cursor = nextValue.length;
    setActiveMentionField(field);
    setMentionMatch({ field, query: '', start: cursor - 1, end: cursor });
    setMentionIndex(0);
    setTimeout(() => {
      if (targetRef.current) {
        targetRef.current.focus();
        targetRef.current.setSelectionRange(cursor, cursor);
      }
    }, 10);
  }

  function handleReplyToUser(targetUser: User) {
    if (!currentUser) {
      onOpenAuthModal();
      return;
    }
    const token = `@${targetUser.name}`;
    const targetField = isCreator ? 'body' : 'change';
    const updater = (prev: string) => {
      if (prev.toLowerCase().includes(token.toLowerCase())) return prev;
      return prev.trim() ? `${prev.trimEnd()} ${token} ` : `${token} `;
    };
    if (isCreator) {
      setBody(updater);
    } else {
      setWhatToChange(updater);
    }
    setMentionedUserIds((prev) =>
      prev.includes(targetUser.id) ? prev : [...prev, targetUser.id]
    );
    const targetRef = getFieldRef(targetField);
    setTimeout(() => {
      targetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      targetRef.current?.focus();
    }, 30);
  }

  async function handleImproveDescription() {
    setImprovingDesc(true);
    setDescAiError('');
    try {
      const res = await fetch('/api/ai/improve-description', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: project.title,
          craft: project.craft,
          description: project.description,
          pinnedQuestion: project.pinnedQuestion,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate suggestions.');
      }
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

  async function handleApplyDescriptionSuggestion() {
    if (!descSuggestion) return;
    setSavingDesc(true);
    try {
      await onUpdateDescription(project.id, descSuggestion.improvedDescription);
      setDescSuggestion(null);
    } finally {
      setSavingDesc(false);
    }
  }

  async function handleSuggestReviewers() {
    setSuggestingReviewers(true);
    setReviewerAiError('');
    try {
      const res = await fetch('/api/ai/suggest-reviewers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: project.title,
          craft: project.craft,
          description: project.description,
          pinnedQuestion: project.pinnedQuestion,
          excludeUserId: project.authorId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not suggest reviewers.');
      }
      setReviewerSuggestions(data.suggestions || []);
    } catch (err) {
      setReviewerAiError(
        err instanceof Error ? err.message : 'Unable to reach AI assistant.'
      );
    } finally {
      setSuggestingReviewers(false);
    }
  }

  async function handleToggleProjectTag(targetUserId: string) {
    if (!isCreator) return;
    const currentTagged = project.taggedReviewerIds || [];
    const nextTagged = currentTagged.includes(targetUserId)
      ? currentTagged.filter((id) => id !== targetUserId)
      : [...currentTagged, targetUserId].slice(0, 5);
    setSavingTags(true);
    try {
      await onTagReviewers(project.id, nextTagged);
    } finally {
      setSavingTags(false);
    }
  }

  async function handleFeedbackSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuthModal();
      return;
    }

    const cleanWorks = whatWorks.trim();
    const cleanChange = whatToChange.trim();
    const combinedReviewerBody =
      cleanWorks && cleanChange
        ? `What works:\n${cleanWorks}\n\nWhat I'd change:\n${cleanChange}`
        : cleanWorks
        ? `What works:\n${cleanWorks}`
        : cleanChange
        ? `What I'd change:\n${cleanChange}`
        : '';

    const finalBody = isCreator ? body.trim() : combinedReviewerBody;

    if (!finalBody && (isCreator || !nextStep.trim())) {
      setFormError(
        isCreator
          ? 'Write a comment or reply before posting.'
          : 'Write a brief note on what works or what you would change.'
      );
      return;
    }

    const detectedMentionIds = users
      .filter(
        (u) =>
          u.id !== currentUser.id &&
          finalBody.toLowerCase().includes(`@${u.name.toLowerCase()}`)
      )
      .map((u) => u.id);
    const allMentionedIds = Array.from(
      new Set([...mentionedUserIds, ...detectedMentionIds])
    );

    setSubmitting(true);
    setFormError('');
    try {
      await onSubmitFeedback(project.id, {
        body: finalBody,
        nextStep:
          !isCreator && showNextStep && nextStep.trim()
            ? nextStep.trim()
            : undefined,
        pin: !isCreator ? draftPin || undefined : undefined,
        mentionedUserIds: allMentionedIds.length > 0 ? allMentionedIds : undefined,
      });
      setBody('');
      setWhatWorks('');
      setWhatToChange('');
      setMentionedUserIds([]);
      setMentionMatch(null);
      setNextStep('');
      setShowNextStep(false);
      setDraftPin(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMark(feedbackId: string, mark: FeedbackMark | null) {
    if (!isCreator) return;
    setMarkingId(feedbackId);
    try {
      await onMarkFeedback(feedbackId, mark);
    } finally {
      setMarkingId(null);
    }
  }

  async function handleReportSubmit(feedbackId: string) {
    if (!currentUser) {
      onOpenAuthModal();
      return;
    }
    await onReportFeedback(feedbackId, reportReason);
    setReportingId(null);
  }

  function handleUpdateFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUpdateImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleUpdateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!updateNote.trim()) return;
    setPostingUpdate(true);
    try {
      await onPostUpdate(project.id, {
        imageUrl: updateImageUrl.trim() || project.imageUrl || '',
        note: updateNote.trim(),
        linkedFeedbackId: linkedFeedbackId || undefined,
      });
      setUpdateNote('');
      setLinkedFeedbackId('');
      setShowUpdateForm(false);
    } finally {
      setPostingUpdate(false);
    }
  }

  const craftTheme = CRAFT_THEME[project.craft];
  const hasImage = Boolean(project.imageUrl) && !imageFailed;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#6B7280] hover:text-[#111827] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Feed</span>
        </button>
      </div>

      {/* Split Screen: Left 60% (7 cols) / Right 40% (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* LEFT SIDE: Work Showcase, Description & Progress Updates */}
        <div className="lg:col-span-7 min-w-0 space-y-6">
          <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#E5E7EB] space-y-5 min-w-0">
            {hasImage && (
              <div className="space-y-2.5">
                {/* Minimal Pinning Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280]">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#4F46E5]" aria-hidden="true" />
                    <span>
                      {showPins
                        ? isCreator
                          ? 'Feedback pins on your image'
                          : currentUser
                          ? 'Click image to pin feedback'
                          : 'Sign in to pin feedback on image'
                        : 'Pins hidden'}
                    </span>
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowPins((v) => !v)}
                      className="px-2.5 py-1 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] text-[#374151] hover:text-[#111827] hover:bg-[#F3F4F6] font-medium cursor-pointer transition-colors"
                    >
                      {showPins
                        ? `Hide pins (${pinnedItems.length})`
                        : `Show pins (${pinnedItems.length})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLightboxSrc(project.imageUrl || null)}
                      aria-label="Inspect image fullscreen"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F8F9FA] border border-[#E5E7EB] text-[#374151] hover:text-[#111827] hover:bg-[#F3F4F6] font-medium cursor-pointer transition-colors"
                    >
                      <Maximize2 className="w-3 h-3" aria-hidden="true" />
                      <span>Expand</span>
                    </button>
                  </div>
                </div>

                {/* Interactive Pin Canvas */}
                <div
                  onClick={handleImageClick}
                  className={`relative rounded-xl overflow-hidden ${craftTheme.cardTint} select-none ${
                    showPins && !isCreator ? 'cursor-crosshair' : 'cursor-default'
                  }`}
                >
                  <img
                    src={project.imageUrl}
                    alt={project.title}
                    referrerPolicy="no-referrer"
                    onError={() => setImageFailed(true)}
                    className="w-full h-auto block object-cover"
                  />

                  {/* Existing Numbered Pins */}
                  {showPins &&
                    pinnedItems.map((fb) => {
                      if (!fb.pin) return null;
                      const num = pinNumberMap.get(fb.id) || 1;
                      const reviewer = userMap.get(fb.reviewerId);
                      const isActive = activeFeedbackId === fb.id;
                      const pinColor =
                        fb.mark === 'improved'
                          ? 'bg-[#10B981] text-white'
                          : fb.mark === 'helpful'
                          ? 'bg-[#4F46E5] text-white'
                          : 'bg-[#111827] text-white';

                      return (
                        <button
                          key={fb.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            focusFeedbackCard(fb.id);
                          }}
                          onMouseEnter={() => setActiveFeedbackId(fb.id)}
                          onMouseLeave={() => setActiveFeedbackId(null)}
                          style={{
                            left: `${fb.pin.x}%`,
                            top: `${fb.pin.y}%`,
                          }}
                          aria-label={`Pin ${num} by ${reviewer?.name || 'Reviewer'}`}
                          className={`group/pin absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-2 border-white shadow-md flex items-center justify-center text-xs font-bold font-mono tabular-nums transition-transform cursor-pointer ${pinColor} ${
                            isActive
                              ? 'scale-125 ring-4 ring-[#4F46E5]/25 z-20'
                              : 'hover:scale-110 z-10'
                          }`}
                        >
                          {num}
                          <span className="hidden sm:block pointer-events-none opacity-0 group-hover/pin:opacity-100 transition-opacity absolute left-1/2 -translate-x-1/2 bottom-9 w-48 rounded-xl bg-[#111827] text-white text-[11px] font-sans font-normal p-2.5 shadow-lg text-left z-30">
                            <span className="block font-semibold">
                              {reviewer?.name || 'Reviewer'}
                            </span>
                            <span className="block text-slate-300 line-clamp-2 mt-0.5">
                              {fb.body || fb.nextStep}
                            </span>
                          </span>
                        </button>
                      );
                    })}

                  {/* Draft Pin Placed by User */}
                  {showPins && draftPin && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        left: `${draftPin.x}%`,
                        top: `${draftPin.y}%`,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#4F46E5] text-white border-2 border-white shadow-lg ring-4 ring-[#4F46E5]/20 flex items-center justify-center z-20"
                    >
                      <Plus className="w-4 h-4" />
                    </div>
                  )}
                </div>

                {draftPin && (
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-[#EEF2FF] border border-[#E0E7FF] text-xs text-[#111827]">
                    <span className="font-medium">
                      Pin placed on image—write your feedback in the box and submit.
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => textareaRef.current?.focus()}
                        className="font-semibold text-[#4F46E5] underline cursor-pointer lg:hidden"
                      >
                        Write Note
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftPin(null)}
                        className="text-[#6B7280] hover:text-[#111827] font-medium cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Craft-Native Code Block for Frontend Dev */}
            {project.codeSnippet && (
              <div className="rounded-xl bg-[#111827] text-slate-100 p-4 sm:p-5 overflow-x-auto">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-300 mb-3">
                  <Code2 className="w-4 h-4" aria-hidden="true" />
                  <span>Code Snippet</span>
                </div>
                <pre className="font-mono text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                  {project.codeSnippet}
                </pre>
              </div>
            )}

            {/* Craft-Native Editorial Excerpt for Product Writing */}
            {project.writingExcerpt && (
              <div className="rounded-xl bg-[#F0FDF4] border border-[#DCFCE7] p-5 sm:p-6">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#15803D] mb-2.5">
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>Copy &amp; Writeup Excerpt</span>
                </div>
                <div className="text-[15px] leading-relaxed text-[#111827] whitespace-pre-line">
                  {project.writingExcerpt}
                </div>
              </div>
            )}

            {/* Craft-Native Repo / Live Link Showcase when no image, code, or excerpt */}
            {!hasImage && !project.codeSnippet && !project.writingExcerpt && project.liveUrl && (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`block rounded-xl p-5 border transition-colors ${
                  project.craft === 'Frontend Dev'
                    ? 'bg-[#111827] border-[#1F2937] text-slate-100 hover:border-[#4F46E5]'
                    : 'bg-[#F8F9FA] border-[#E5E7EB] text-[#111827] hover:border-[#4F46E5]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold mb-1.5 ${
                        project.craft === 'Frontend Dev'
                          ? 'text-indigo-300'
                          : 'text-[#4F46E5]'
                      }`}
                    >
                      {project.craft === 'Frontend Dev' ? (
                        <Code2 className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <FileText className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {project.craft === 'Frontend Dev'
                          ? 'GitHub Repository / Live Demo'
                          : 'Linked Work'}
                      </span>
                    </div>
                    <p className="text-sm font-mono truncate">
                      {project.liveUrl}
                    </p>
                  </div>
                  <ExternalLink className="w-4 h-4 shrink-0 opacity-75" aria-hidden="true" />
                </div>
              </a>
            )}

            <div className="px-1 min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] tracking-tight [text-wrap:balance] break-words min-w-0">
                  {project.title}
                </h1>
                <CraftTag craft={project.craft} size="md" />
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2.5 text-sm text-[#6B7280]">
                {author && (
                  <button
                    type="button"
                    onClick={() => onOpenProfile(author.id)}
                    className="inline-flex items-center gap-2 font-medium text-[#111827] hover:underline cursor-pointer"
                  >
                    <span
                      className="w-6 h-6 rounded-full inline-flex items-center justify-center text-[11px] font-semibold"
                      style={{
                        backgroundColor: author.avatarBg,
                        color: author.avatarText,
                      }}
                    >
                      {author.avatarInitials}
                    </span>
                    <span>{author.name}</span>
                  </button>
                )}
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Posted {formatShortDate(project.createdAt)}
                </span>
                {project.liveUrl && (
                  <>
                    <span aria-hidden="true">·</span>
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#4F46E5] hover:text-[#4338CA] underline underline-offset-4"
                    >
                      <span>
                        {project.craft === 'Frontend Dev'
                          ? 'View Repo / Live Demo'
                          : 'View Live Work'}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </>
                )}
              </div>

              <div className="mt-5 space-y-3 min-w-0">
                <p className="text-[15px] text-[#111827]/90 leading-relaxed whitespace-pre-line break-words">
                  {project.description}
                </p>

                {isCreator && (
                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      disabled={improvingDesc}
                      onClick={handleImproveDescription}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA] disabled:opacity-50 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {improvingDesc ? 'Improving description...' : 'Improve description with AI'}
                      </span>
                    </button>
                  </div>
                )}

                {descAiError && (
                  <p className="text-xs text-[#EF4444]">{descAiError}</p>
                )}

                {descSuggestion && (
                  <div className="rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5]">
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Suggested Description</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setDescSuggestion(null)}
                        className="text-xs text-[#6B7280] hover:text-[#111827] cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                    <p className="text-sm text-[#111827] leading-relaxed">
                      {descSuggestion.improvedDescription}
                    </p>
                    {descSuggestion.tips.length > 0 && (
                      <ul className="space-y-1 text-xs text-[#6B7280] list-disc pl-4">
                        {descSuggestion.tips.map((tip, i) => (
                          <li key={i}>{tip}</li>
                        ))}
                      </ul>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={savingDesc}
                        onClick={handleApplyDescriptionSuggestion}
                        className="px-4 py-1.5 text-xs font-semibold text-white bg-[#4F46E5] rounded-full hover:bg-[#4338CA] disabled:opacity-50 cursor-pointer"
                      >
                        {savingDesc ? 'Applying...' : 'Apply Suggestion'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Tagged Reviewers + AI Reviewer Suggestions */}
              {((project.taggedReviewerIds && project.taggedReviewerIds.length > 0) ||
                isCreator) && (
                <div className="mt-5 pt-4 border-t border-[#E5E7EB] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                      <span className="font-medium text-[#111827]">
                        Tagged reviewers:
                      </span>
                      {project.taggedReviewerIds && project.taggedReviewerIds.length > 0 ? (
                        project.taggedReviewerIds.map((uid) => {
                          const u = userMap.get(uid);
                          if (!u) return null;
                          return (
                            <span
                              key={uid}
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EEF2FF] text-[#4338CA] font-medium"
                            >
                              <button
                                type="button"
                                onClick={() => onOpenProfile(u.id)}
                                className="hover:underline cursor-pointer"
                              >
                                @{u.name}
                              </button>
                              {isCreator && (
                                <button
                                  type="button"
                                  disabled={savingTags}
                                  onClick={() => handleToggleProjectTag(u.id)}
                                  aria-label={`Remove ${u.name}`}
                                  className="hover:text-[#111827] cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </span>
                          );
                        })
                      ) : (
                        <span>None yet</span>
                      )}
                    </div>

                    {isCreator && (
                      <div className="flex flex-wrap items-center gap-2.5 max-w-full">
                        <select
                          aria-label="Tag a reviewer"
                          value=""
                          disabled={savingTags}
                          onChange={(e) => {
                            if (e.target.value) handleToggleProjectTag(e.target.value);
                          }}
                          className="max-w-full text-xs text-[#6B7280] bg-[#F8F9FA] border border-[#E5E7EB] rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                        >
                          <option value="">+ Tag reviewer</option>
                          {users
                            .filter(
                              (u) =>
                                u.id !== project.authorId &&
                                !(project.taggedReviewerIds || []).includes(u.id)
                            )
                            .map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name} ({u.primaryCraft})
                              </option>
                            ))}
                        </select>
                        <button
                          type="button"
                          disabled={suggestingReviewers}
                          onClick={handleSuggestReviewers}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {suggestingReviewers ? 'Matching...' : 'Suggest reviewers'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>

                  {reviewerAiError && (
                    <p className="text-xs text-[#EF4444]">{reviewerAiError}</p>
                  )}

                  {isCreator && reviewerSuggestions.length > 0 && (
                    <div className="rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] divide-y divide-[#E5E7EB]">
                      {reviewerSuggestions.map((sug) => {
                        const u = userMap.get(sug.userId);
                        if (!u) return null;
                        const isTagged = (project.taggedReviewerIds || []).includes(u.id);
                        return (
                          <div
                            key={u.id}
                            className="p-3 flex items-start justify-between gap-3"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span
                                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 mt-0.5"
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
                                    onClick={() => onOpenProfile(u.id)}
                                    className="text-xs font-semibold text-[#111827] hover:text-[#4F46E5] hover:underline cursor-pointer"
                                  >
                                    {u.name}
                                  </button>
                                  <LevelBadge level={sug.level} />
                                  <button
                                    type="button"
                                    onClick={() => onOpenProfile(u.id)}
                                    className="text-[11px] font-medium text-[#4F46E5] hover:underline cursor-pointer"
                                  >
                                    View profile
                                  </button>
                                </div>
                                <p className="text-xs text-[#6B7280] mt-0.5 leading-snug">
                                  {sug.reason}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={savingTags}
                              onClick={() => handleToggleProjectTag(u.id)}
                              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold shrink-0 cursor-pointer transition-colors disabled:opacity-50 ${
                                isTagged
                                  ? 'bg-[#10B981] text-white'
                                  : 'bg-white border border-[#D1D5DB] text-[#111827] hover:border-[#4F46E5] hover:text-[#4F46E5]'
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
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Dedicated Progress Updates (Before & After) Section */}
          <section className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E5E7EB] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#111827] tracking-tight">
                  Progress Updates
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Before &amp; after iterations showing how feedback shaped the work.
                </p>
              </div>
              {isCreator && !showUpdateForm && (
                <button
                  type="button"
                  onClick={() => setShowUpdateForm(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] rounded-full hover:bg-[#4338CA] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Post Update</span>
                </button>
              )}
            </div>

            {isCreator && showUpdateForm && (
              <form
                onSubmit={handleUpdateSubmit}
                className="rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] p-4 space-y-3.5"
              >
                <div>
                  <label className="block text-xs font-medium text-[#111827] mb-1">
                    What did you change based on the feedback?
                  </label>
                  <textarea
                    rows={2}
                    value={updateNote}
                    onChange={(e) => setUpdateNote(e.target.value)}
                    placeholder="e.g., Increased CTA button contrast and simplified the secondary action..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] bg-white text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5] resize-none"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium text-[#111827]">
                        Updated Image URL (Optional)
                      </span>
                      <label className="inline-flex items-center gap-1 text-xs text-[#4F46E5] hover:text-[#4338CA] cursor-pointer font-medium">
                        <Upload className="w-3 h-3" />
                        <span>Upload</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleUpdateFile}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    <input
                      type="text"
                      value={updateImageUrl.startsWith('data:') ? '' : updateImageUrl}
                      onChange={(e) => setUpdateImageUrl(e.target.value)}
                      placeholder="Image URL or upload file"
                      className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white text-xs text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#111827] mb-1">
                      Link Helpful Review (Optional)
                    </label>
                    <select
                      value={linkedFeedbackId}
                      onChange={(e) => setLinkedFeedbackId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-xs text-[#111827] bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                    >
                      <option value="">None linked</option>
                      {markedFeedbackOptions.map((fb) => {
                        const r = userMap.get(fb.reviewerId);
                        return (
                          <option key={fb.id} value={fb.id}>
                            {r?.name || 'Reviewer'}: {fb.body.slice(0, 42)}...
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowUpdateForm(false)}
                    className="px-4 py-2 text-xs font-medium text-[#6B7280] hover:text-[#111827] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={postingUpdate}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] rounded-full hover:bg-[#4338CA] cursor-pointer"
                  >
                    {postingUpdate ? 'Saving...' : 'Publish Update'}
                  </button>
                </div>
              </form>
            )}

            {project.updates.length === 0 ? (
              <div className="rounded-xl bg-[#F8F9FA] px-4 py-4 text-xs text-[#6B7280]">
                No progress updates posted yet.
              </div>
            ) : (
              <div className="space-y-3">
                {project.updates.map((upd) => {
                  const linked = upd.linkedFeedbackId
                    ? allFeedback.find((f) => f.id === upd.linkedFeedbackId)
                    : undefined;
                  const linkedAuthor = linked
                    ? userMap.get(linked.reviewerId)
                    : undefined;

                  return (
                    <div
                      key={upd.id}
                      className="rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#15803D] bg-[#DCFCE7] px-2.5 py-0.5 rounded-full">
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Iteration Posted</span>
                        </span>
                        <span className="text-[#6B7280] tabular-nums">
                          {formatShortDate(upd.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm text-[#111827] leading-relaxed">
                        {upd.note}
                      </p>
                      {linked && linkedAuthor && (
                        <div className="text-xs text-[#6B7280] bg-white rounded-lg px-3 py-2 border border-[#E5E7EB]">
                          Inspired by{' '}
                          <button
                            type="button"
                            onClick={() => onOpenProfile(linkedAuthor.id)}
                            className="font-semibold text-[#111827] hover:underline cursor-pointer"
                          >
                            {linkedAuthor.name}
                          </button>
                          : {linked.body.slice(0, 110)}
                          {linked.body.length > 110 ? '...' : ''}
                        </div>
                      )}
                      {upd.imageUrl && upd.imageUrl !== project.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setLightboxSrc(upd.imageUrl || null)}
                          className="block w-full aspect-[16/9] rounded-lg overflow-hidden bg-white border border-[#E5E7EB] cursor-pointer"
                        >
                          <img
                            src={upd.imageUrl}
                            alt="Updated iteration"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT SIDE: Pinned Question, Progressive Feedback Form & Critique Thread */}
        <div className="lg:col-span-5 min-w-0 space-y-5">
          {/* Top: Creator's Question Pinned Prominently */}
          <div className="bg-white rounded-2xl p-5 border border-[#E5E7EB]">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5] mb-1.5">
              <MessageCircleQuestion className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Feedback question</span>
            </div>
            <p className="text-[16px] sm:text-[17px] font-semibold text-[#111827] leading-snug">
              {project.pinnedQuestion}
            </p>
          </div>

          {/* Middle: Reviewer Structured Feedback Form OR Creator Reply Form */}
          <form
            onSubmit={handleFeedbackSubmit}
            className="bg-white rounded-2xl p-5 border border-[#E5E7EB] space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#111827]">
                {isCreator ? 'Add a Comment or Reply' : 'Leave Structured Feedback'}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => triggerMentionPicker(isCreator ? 'body' : undefined)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#4F46E5] hover:text-[#4338CA] cursor-pointer"
                >
                  <AtSign className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mention</span>
                </button>
                <span className="text-xs text-[#6B7280]">
                  {isCreator ? 'Author' : project.craft}
                </span>
              </div>
            </div>

            {!isCreator && draftPin && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#EEF2FF] border border-[#E0E7FF] text-xs text-[#111827]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <MapPin className="w-3.5 h-3.5 text-[#4F46E5]" aria-hidden="true" />
                  <span>Pinned to image spot ({draftPin.x}%, {draftPin.y}%)</span>
                </span>
                <button
                  type="button"
                  onClick={() => setDraftPin(null)}
                  className="text-[#4F46E5] hover:text-[#4338CA] font-semibold cursor-pointer"
                >
                  Clear pin
                </button>
              </div>
            )}

            {isCreator ? (
              <div className="relative">
                <textarea
                  ref={textareaRef}
                  id="feedback-body"
                  rows={3}
                  value={body}
                  aria-label="Reply or add context"
                  onChange={(e) => {
                    const next = e.target.value;
                    setBody(next);
                    detectMentionAtCursor('body', next, e.target.selectionStart);
                  }}
                  onClick={(e) =>
                    detectMentionAtCursor(
                      'body',
                      e.currentTarget.value,
                      e.currentTarget.selectionStart
                    )
                  }
                  onKeyDown={(e) => {
                    if (!mentionMatch || mentionMatch.field !== 'body' || mentionCandidates.length === 0) return;
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setMentionIndex((i) => (i + 1) % mentionCandidates.length);
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setMentionIndex(
                        (i) => (i - 1 + mentionCandidates.length) % mentionCandidates.length
                      );
                    } else if (e.key === 'Enter' || e.key === 'Tab') {
                      e.preventDefault();
                      insertMentionUser(mentionCandidates[mentionIndex]);
                    } else if (e.key === 'Escape') {
                      setMentionMatch(null);
                    }
                  }}
                  placeholder="Reply to a reviewer (type @ to mention), or add context..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-sm text-[#111827] placeholder:text-[#6B7280] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5] resize-y"
                />
                {mentionMatch && mentionMatch.field === 'body' && mentionCandidates.length > 0 && (
                  <div
                    role="listbox"
                    aria-label="Mention a user"
                    className="absolute left-0 right-0 mt-1 bg-white rounded-xl border border-[#E5E7EB] shadow-lg overflow-hidden z-30 divide-y divide-[#E5E7EB]"
                  >
                    {mentionCandidates.map((candidate, idx) => (
                      <button
                        key={candidate.id}
                        type="button"
                        role="option"
                        aria-selected={idx === mentionIndex}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          insertMentionUser(candidate);
                        }}
                        className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                          idx === mentionIndex
                            ? 'bg-[#EEF2FF] text-[#111827]'
                            : 'bg-white hover:bg-[#F8F9FA] text-[#111827]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <span
                            className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold shrink-0"
                            style={{
                              backgroundColor: candidate.avatarBg,
                              color: candidate.avatarText,
                            }}
                          >
                            {candidate.avatarInitials}
                          </span>
                          <span className="font-semibold truncate">
                            {candidate.name}
                          </span>
                        </span>
                        <span className="text-[#6B7280] shrink-0">
                          {candidate.primaryCraft}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative space-y-1">
                  <label
                    htmlFor="feedback-works"
                    className="block text-xs font-medium text-[#111827]"
                  >
                    What works
                  </label>
                  <textarea
                    ref={worksRef}
                    id="feedback-works"
                    rows={2}
                    value={whatWorks}
                    onFocus={() => setActiveMentionField('works')}
                    onChange={(e) => {
                      const next = e.target.value;
                      setWhatWorks(next);
                      detectMentionAtCursor('works', next, e.target.selectionStart);
                    }}
                    onClick={(e) =>
                      detectMentionAtCursor(
                        'works',
                        e.currentTarget.value,
                        e.currentTarget.selectionStart
                      )
                    }
                    onKeyDown={(e) => {
                      if (!mentionMatch || mentionMatch.field !== 'works' || mentionCandidates.length === 0) return;
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setMentionIndex((i) => (i + 1) % mentionCandidates.length);
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setMentionIndex(
                          (i) => (i - 1 + mentionCandidates.length) % mentionCandidates.length
                        );
                      } else if (e.key === 'Enter' || e.key === 'Tab') {
                        e.preventDefault();
                        insertMentionUser(mentionCandidates[mentionIndex]);
                      } else if (e.key === 'Escape') {
                        setMentionMatch(null);
                      }
                    }}
                    placeholder="What feels clear or strong so far?"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-sm text-[#111827] placeholder:text-[#6B7280] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5] resize-y"
                  />
                  {mentionMatch && mentionMatch.field === 'works' && mentionCandidates.length > 0 && (
                    <div
                      role="listbox"
                      aria-label="Mention a user"
                      className="absolute left-0 right-0 mt-1 bg-white rounded-xl border border-[#E5E7EB] shadow-lg overflow-hidden z-30 divide-y divide-[#E5E7EB]"
                    >
                      {mentionCandidates.map((candidate, idx) => (
                        <button
                          key={candidate.id}
                          type="button"
                          role="option"
                          aria-selected={idx === mentionIndex}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            insertMentionUser(candidate);
                          }}
                          className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                            idx === mentionIndex
                              ? 'bg-[#EEF2FF] text-[#111827]'
                              : 'bg-white hover:bg-[#F8F9FA] text-[#111827]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <span
                              className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold shrink-0"
                              style={{
                                backgroundColor: candidate.avatarBg,
                                color: candidate.avatarText,
                              }}
                            >
                              {candidate.avatarInitials}
                            </span>
                            <span className="font-semibold truncate">
                              {candidate.name}
                            </span>
                          </span>
                          <span className="text-[#6B7280] shrink-0">
                            {candidate.primaryCraft}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative space-y-1">
                  <label
                    htmlFor="feedback-change"
                    className="block text-xs font-medium text-[#111827]"
                  >
                    What would you change
                  </label>
                  <textarea
                    ref={changeRef}
                    id="feedback-change"
                    rows={3}
                    value={whatToChange}
                    onFocus={() => setActiveMentionField('change')}
                    onChange={(e) => {
                      const next = e.target.value;
                      setWhatToChange(next);
                      detectMentionAtCursor('change', next, e.target.selectionStart);
                    }}
                    onClick={(e) =>
                      detectMentionAtCursor(
                        'change',
                        e.currentTarget.value,
                        e.currentTarget.selectionStart
                      )
                    }
                    onKeyDown={(e) => {
                      if (!mentionMatch || mentionMatch.field !== 'change' || mentionCandidates.length === 0) return;
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setMentionIndex((i) => (i + 1) % mentionCandidates.length);
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setMentionIndex(
                          (i) => (i - 1 + mentionCandidates.length) % mentionCandidates.length
                        );
                      } else if (e.key === 'Enter' || e.key === 'Tab') {
                        e.preventDefault();
                        insertMentionUser(mentionCandidates[mentionIndex]);
                      } else if (e.key === 'Escape') {
                        setMentionMatch(null);
                      }
                    }}
                    placeholder="Answer the creator's question and share anything else you noticed (type @ to mention)..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-sm text-[#111827] placeholder:text-[#6B7280] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5] resize-y"
                  />
                  {mentionMatch && mentionMatch.field === 'change' && mentionCandidates.length > 0 && (
                    <div
                      role="listbox"
                      aria-label="Mention a user"
                      className="absolute left-0 right-0 mt-1 bg-white rounded-xl border border-[#E5E7EB] shadow-lg overflow-hidden z-30 divide-y divide-[#E5E7EB]"
                    >
                      {mentionCandidates.map((candidate, idx) => (
                        <button
                          key={candidate.id}
                          type="button"
                          role="option"
                          aria-selected={idx === mentionIndex}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            insertMentionUser(candidate);
                          }}
                          className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                            idx === mentionIndex
                              ? 'bg-[#EEF2FF] text-[#111827]'
                              : 'bg-white hover:bg-[#F8F9FA] text-[#111827]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <span
                              className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold shrink-0"
                              style={{
                                backgroundColor: candidate.avatarBg,
                                color: candidate.avatarText,
                              }}
                            >
                              {candidate.avatarInitials}
                            </span>
                            <span className="font-semibold truncate">
                              {candidate.name}
                            </span>
                          </span>
                          <span className="text-[#6B7280] shrink-0">
                            {candidate.primaryCraft}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {!isCreator && (
              !showNextStep ? (
                <button
                  type="button"
                  onClick={() => setShowNextStep(true)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#4F46E5] hover:text-[#4338CA] cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add suggested next step</span>
                </button>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="feedback-next-step"
                      className="text-xs font-medium text-[#111827]"
                    >
                      One Suggested Next Step (Optional)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowNextStep(false);
                        setNextStep('');
                      }}
                      className="text-xs text-[#6B7280] hover:text-[#111827] cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                  <textarea
                    id="feedback-next-step"
                    rows={2}
                    value={nextStep}
                    onChange={(e) => setNextStep(e.target.value)}
                    placeholder="Suggest one concrete change the creator could try next..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-sm text-[#111827] placeholder:text-[#6B7280] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5] resize-none"
                  />
                </div>
              )
            )}

            {formError && <p className="text-xs text-[#EF4444] font-medium">{formError}</p>}

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs text-[#6B7280] truncate">
                {currentUser
                  ? `Posting as ${currentUser.name}`
                  : 'Sign in required to post'}
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#4F46E5] rounded-full hover:bg-[#4338CA] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {currentUser
                  ? submitting
                    ? 'Posting...'
                    : isCreator
                    ? 'Post Comment'
                    : 'Submit Feedback'
                  : 'Sign In to Submit'}
              </button>
            </div>
          </form>

          {/* Bottom: Existing Feedback & Comments */}
          <section className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-semibold text-[#111827] tabular-nums">
                  Feedback &amp; Comments ({projectFeedback.filter((f) => !f.hidden).length})
                </h2>
                {isCreator && unmarkedCount > 0 && (
                  <span className="text-xs font-medium text-[#4F46E5] tabular-nums">
                    · {unmarkedCount} to mark
                  </span>
                )}
              </div>
              {isCreator && hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHidden((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  {showHidden ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {showHidden
                      ? 'Hide hidden'
                      : `Show ${hiddenCount} hidden`}
                  </span>
                </button>
              )}
            </div>

            {visibleFeedback.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 text-center border border-[#E5E7EB]">
                <p className="text-sm font-medium text-[#111827]">
                  No reviews yet
                </p>
                <p className="text-xs text-[#6B7280] mt-1">
                  {isCreator
                    ? 'Helpful reviews can be marked right here once reviewers respond.'
                    : 'Be the first to answer the question above.'}
                </p>
              </div>
            ) : (
              visibleFeedback.map((fb) => {
                const reviewer = userMap.get(fb.reviewerId);
                const isAuthorComment = fb.reviewerId === project.authorId;
                const summary = reviewer
                  ? reviewerSummaries.get(reviewer.id)
                  : undefined;
                const craftRep = summary?.byCraft[project.craft];
                const pinNumber = pinNumberMap.get(fb.id);
                const isHighlighted = activeFeedbackId === fb.id;

                const alreadyReported = currentUser
                  ? fb.reports.some((r) => r.reporterId === currentUser.id)
                  : false;

                const canCreatorMark =
                  isCreator &&
                  !isAuthorComment &&
                  fb.mark === null &&
                  !fb.hidden;

                const canCreatorUndoMark =
                  isCreator &&
                  !isAuthorComment &&
                  fb.mark !== null &&
                  !fb.hidden;

                return (
                  <article
                    key={fb.id}
                    ref={(el) => {
                      commentRefs.current[fb.id] = el;
                    }}
                    onMouseEnter={() => {
                      if (pinNumber) setActiveFeedbackId(fb.id);
                    }}
                    onMouseLeave={() => {
                      if (pinNumber) setActiveFeedbackId(null);
                    }}
                    className={`bg-white rounded-2xl p-4 sm:p-5 border transition-colors space-y-3 ${
                      fb.hidden
                        ? 'opacity-65 border-[#E5E7EB]'
                        : isHighlighted
                        ? 'border-[#4F46E5] ring-2 ring-[#4F46E5]/20'
                        : fb.mark === 'improved'
                        ? 'border-[#10B981]/50'
                        : isAuthorComment
                        ? 'bg-[#F8F9FA]/70 border-[#E5E7EB]'
                        : 'border-[#E5E7EB]'
                    }`}
                  >
                    {/* Reviewer / Author header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center flex-wrap gap-2">
                          {pinNumber && (
                            <button
                              type="button"
                              onClick={() =>
                                setActiveFeedbackId(
                                  activeFeedbackId === fb.id ? null : fb.id
                                )
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#4F46E5] text-white text-[11px] font-bold font-mono tabular-nums cursor-pointer"
                            >
                              <MapPin className="w-2.5 h-2.5" aria-hidden="true" />
                              <span>#{pinNumber}</span>
                            </button>
                          )}
                          {reviewer && (
                            <button
                              type="button"
                              onClick={() => onOpenProfile(reviewer.id)}
                              className="text-sm font-semibold text-[#111827] hover:underline cursor-pointer"
                            >
                              {reviewer.name}
                            </button>
                          )}
                          {isAuthorComment ? (
                            <span className="text-[11px] font-semibold text-[#4338CA] bg-[#EEF2FF] px-2 py-0.5 rounded-full">
                              Author
                            </span>
                          ) : (
                            <>
                              {craftRep && craftRep.level !== 'New' && (
                                <LevelBadge
                                  level={craftRep.level}
                                  craft={project.craft}
                                />
                              )}
                              {summary?.isFoundingReviewer && (
                                <span className="text-[11px] font-semibold text-[#B45309] bg-[#FEF3C7] px-2 py-0.5 rounded-full">
                                  Founding
                                </span>
                              )}
                            </>
                          )}
                        </div>
                        <div className="text-xs text-[#6B7280] mt-0.5 tabular-nums">
                          {formatShortDate(fb.createdAt)}
                          {fb.hidden && ' · Hidden'}
                        </div>
                      </div>

                      {/* Verified Creator Mark Badge */}
                      {fb.mark === 'improved' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#10B981] text-white whitespace-nowrap shrink-0">
                          <Sparkles className="w-3 h-3" aria-hidden="true" />
                          <span>Improved My Work · +2 pts</span>
                        </span>
                      )}
                      {fb.mark === 'helpful' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F3F4F6] text-[#374151] border border-[#D1D5DB] whitespace-nowrap shrink-0">
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Was Helpful · +1 pt</span>
                        </span>
                      )}
                    </div>

                    {/* Critique / Comment Body with Safe Highlighted @Mentions */}
                    {fb.body && renderFeedbackBody(fb.body, users, onOpenProfile)}

                    {/* Suggested Next Step (only for reviewer feedback) */}
                    {!isAuthorComment && fb.nextStep && (
                      <div className="rounded-xl bg-[#F8F9FA] px-3.5 py-2.5 text-xs text-[#111827] leading-relaxed break-words">
                        <span className="font-semibold">
                          Next step:{' '}
                        </span>
                        <span className="text-[#4B5563]">{fb.nextStep}</span>
                      </div>
                    )}

                    {/* Creator's Mark Action Buttons (PRD Spec: Outline Was Helpful + Solid Emerald Improved My Work) */}
                    {canCreatorMark && (
                      <div className="pt-3 border-t border-[#E5E7EB] flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={markingId === fb.id}
                          onClick={() => handleMark(fb.id, 'helpful')}
                          className="px-3.5 py-1.5 text-xs font-semibold rounded-full bg-white text-[#374151] border border-[#D1D5DB] hover:bg-[#F9FAFB] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          Was Helpful (+1 pt)
                        </button>
                        <button
                          type="button"
                          disabled={markingId === fb.id}
                          onClick={() => handleMark(fb.id, 'improved')}
                          className="px-3.5 py-1.5 text-xs font-semibold rounded-full bg-[#10B981] text-white hover:bg-[#059669] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          Improved My Work (+2 pts)
                        </button>
                      </div>
                    )}

                    {/* Compact Footer Controls */}
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B7280]">
                      <div className="flex items-center gap-3">
                        {reviewer && reviewer.id !== currentUser?.id && (
                          <button
                            type="button"
                            onClick={() => handleReplyToUser(reviewer)}
                            className="inline-flex items-center gap-1 hover:text-[#4F46E5] font-medium cursor-pointer"
                          >
                            <AtSign className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Reply</span>
                          </button>
                        )}

                        {isCreator && (
                          <button
                            type="button"
                            onClick={() => onToggleHide(fb.id, !fb.hidden)}
                            className="inline-flex items-center gap-1 hover:text-[#111827] cursor-pointer"
                          >
                            {fb.hidden ? (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                <span>Unhide</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                <span>Hide</span>
                              </>
                            )}
                          </button>
                        )}

                        {!isCreator && (
                          <button
                            type="button"
                            onClick={() =>
                              currentUser
                                ? setReportingId(
                                    reportingId === fb.id ? null : fb.id
                                  )
                                : onOpenAuthModal()
                            }
                            disabled={alreadyReported}
                            className="inline-flex items-center gap-1 text-[#EF4444] hover:opacity-80 disabled:opacity-50 cursor-pointer"
                          >
                            <Flag className="w-3 h-3" />
                            <span>
                              {alreadyReported ? 'Reported' : 'Report'}
                            </span>
                          </button>
                        )}
                      </div>

                      {canCreatorUndoMark && (
                        <button
                          type="button"
                          disabled={markingId === fb.id}
                          onClick={() => handleMark(fb.id, null)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] hover:text-[#111827] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          <span>Undo mark</span>
                        </button>
                      )}
                    </div>

                    {/* Inline Report Picker */}
                    {reportingId === fb.id && (
                      <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] space-y-2">
                        <label className="block text-xs font-medium text-[#111827]">
                          Reason for report
                        </label>
                        <select
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] text-xs bg-white text-[#111827]"
                        >
                          <option value="Generic praise or off-topic">
                            Generic praise or off-topic
                          </option>
                          <option value="Unconstructive or disrespectful">
                            Unconstructive or disrespectful
                          </option>
                          <option value="Spam or self-promotion">
                            Spam or self-promotion
                          </option>
                        </select>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setReportingId(null)}
                            className="px-2.5 py-1 text-xs text-[#6B7280] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReportSubmit(fb.id)}
                            className="px-3 py-1 text-xs font-semibold text-white bg-[#EF4444] rounded-lg cursor-pointer"
                          >
                            Submit Report
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </section>
        </div>
      </div>

      {/* Fullscreen Image Lightbox */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxSrc(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            aria-label="Close fullscreen view"
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxSrc}
            alt={project.title}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-full rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}
    </main>
  );
}
