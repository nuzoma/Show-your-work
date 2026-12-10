import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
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
  Plus,
  RotateCcw,
  Share,
  Sparkles,
  Trash2,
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
import { api } from '../api';
import { checkImageFile, uploadImage } from '../utils/imageUpload';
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
  onDeleteProject: (projectId: string) => Promise<void>;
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
          className="text-[#111111] font-semibold underline underline-offset-2 cursor-pointer"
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
  onDeleteProject,
}: ProjectDetailProps) {
  const [body, setBody] = useState('');
  const [mentionedUserIds, setMentionedUserIds] = useState<string[]>([]);
  const [mentionMatch, setMentionMatch] = useState<{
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
  const [copiedProjectLink, setCopiedProjectLink] = useState(false);

  // P1 Progress Update state
  const [showUpdateForm, setShowUpdateForm] = useState(false);
  const [updateImageUrl, setUpdateImageUrl] = useState(project.imageUrl || '');
  const [updateNote, setUpdateNote] = useState('');
  const [linkedFeedbackId, setLinkedFeedbackId] = useState('');
  const [postingUpdate, setPostingUpdate] = useState(false);
  // A picked file is uploaded when the update is published.
  const [pendingUpdateFile, setPendingUpdateFile] = useState<File | null>(null);
  const [updateError, setUpdateError] = useState('');

  // AI Description Improvement state
  const [improvingDesc, setImprovingDesc] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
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
      textareaRef.current?.focus();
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

  function detectMentionAtCursor(nextValue: string, cursorPos: number | null) {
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
    setMentionMatch({ query, start, end: cursorPos });
    setMentionIndex(0);
  }

  function insertMentionUser(user: User) {
    if (!mentionMatch) return;
    const before = body.slice(0, mentionMatch.start);
    const after = body.slice(mentionMatch.end);
    const token = `@${user.name} `;
    const nextBody = `${before}${token}${after.replace(/^\s+/, '')}`;
    setBody(nextBody);
    setMentionedUserIds((prev) =>
      prev.includes(user.id) ? prev : [...prev, user.id]
    );
    setMentionMatch(null);
    const nextCursor = before.length + token.length;
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    }, 10);
  }

  function handleReplyToUser(targetUser: User) {
    if (!currentUser) {
      onOpenAuthModal();
      return;
    }
    const token = `@${targetUser.name}`;
    setBody((prev) => {
      if (prev.toLowerCase().includes(token.toLowerCase())) return prev;
      return prev.trim() ? `${prev.trimEnd()} ${token} ` : `${token} `;
    });
    setMentionedUserIds((prev) =>
      prev.includes(targetUser.id) ? prev : [...prev, targetUser.id]
    );
    setTimeout(() => {
      textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      textareaRef.current?.focus();
    }, 30);
  }

  async function handleImproveDescription() {
    setImprovingDesc(true);
    setDescAiError('');
    try {
      const data = await api<{ improvedDescription: string; tips?: string[] }>(
        '/api/ai/improve-description',
        {
          body: {
            title: project.title,
            craft: project.craft,
            description: project.description,
            pinnedQuestion: project.pinnedQuestion,
          },
        }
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

  async function handleApplyDescriptionSuggestion() {
    if (!descSuggestion) return;
    setSavingDesc(true);
    try {
      await onUpdateDescription(project.id, descSuggestion.improvedDescription);
      setDescSuggestion(null);
    } catch {
      // App shows an error toast; the suggestion stays so it can be applied again.
    } finally {
      setSavingDesc(false);
    }
  }

  async function handleSuggestReviewers() {
    setSuggestingReviewers(true);
    setReviewerAiError('');
    try {
      // The server leaves out the signed-in user (the creator) from suggestions.
      const data = await api<{ suggestions?: ReviewerSuggestion[] }>(
        '/api/ai/suggest-reviewers',
        {
          body: {
            title: project.title,
            craft: project.craft,
            description: project.description,
            pinnedQuestion: project.pinnedQuestion,
          },
        }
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

  async function handleToggleProjectTag(targetUserId: string) {
    if (!isCreator) return;
    const currentTagged = project.taggedReviewerIds || [];
    const nextTagged = currentTagged.includes(targetUserId)
      ? currentTagged.filter((id) => id !== targetUserId)
      : [...currentTagged, targetUserId].slice(0, 5);
    setSavingTags(true);
    try {
      await onTagReviewers(project.id, nextTagged);
    } catch {
      // App shows an error toast.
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
    if (!body.trim() && (isCreator || !nextStep.trim())) {
      setFormError(
        isCreator
          ? 'Write a comment or reply before posting.'
          : 'Write a brief note on what works or what you would change.'
      );
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      await onSubmitFeedback(project.id, {
        body: body.trim(),
        nextStep:
          !isCreator && showNextStep && nextStep.trim()
            ? nextStep.trim()
            : undefined,
        pin: !isCreator ? draftPin || undefined : undefined,
        mentionedUserIds:
          mentionedUserIds.length > 0 ? mentionedUserIds : undefined,
      });
      setBody('');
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
    try {
      await onReportFeedback(feedbackId, reportReason);
      setReportingId(null);
    } catch {
      // App shows an error toast; the report form stays open.
    }
  }

  function handleUpdateFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const problem = checkImageFile(file);
    if (problem) {
      setUpdateError(problem);
      return;
    }
    setPendingUpdateFile(file);
    setUpdateImageUrl('');
    setUpdateError('');
  }

  async function handleUpdateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!updateNote.trim()) return;
    setPostingUpdate(true);
    setUpdateError('');
    let imageUrl: string;
    try {
      imageUrl = pendingUpdateFile ? await uploadImage(pendingUpdateFile) : updateImageUrl.trim();
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : 'Image upload failed. Try again.');
      setPostingUpdate(false);
      return;
    }
    try {
      await onPostUpdate(project.id, {
        imageUrl: imageUrl || project.imageUrl || '',
        note: updateNote.trim(),
        linkedFeedbackId: linkedFeedbackId || undefined,
      });
      setUpdateNote('');
      setLinkedFeedbackId('');
      setPendingUpdateFile(null);
      setShowUpdateForm(false);
    } catch {
      // App shows an error toast; the form keeps what was typed.
    } finally {
      setPostingUpdate(false);
    }
  }

  const craftTheme = CRAFT_THEME[project.craft];
  const hasImage = Boolean(project.imageUrl) && !imageFailed;

  // "Shared to" shows the reviewers the creator tagged on this project.
  const sharedParticipants = useMemo(
    () =>
      (project.taggedReviewerIds || [])
        .map((id) => userMap.get(id))
        .filter((u): u is User => Boolean(u))
        .slice(0, 4),
    [project.taggedReviewerIds, userMap]
  );

  async function handleCopyProjectLink() {
    try {
      const url = `${window.location.origin}/#project/${project.id}`;
      await navigator.clipboard.writeText(url);
      setCopiedProjectLink(true);
      setTimeout(() => setCopiedProjectLink(false), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  }

  async function handleConfirmDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      // On success App goes back to the feed and this view unmounts.
      await onDeleteProject(project.id);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not delete the project.');
      setDeleting(false);
    }
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Studio Top Bar: Circular Back + Shared to Avatars + Share Link */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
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
          {sharedParticipants.length > 0 && (
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-[#5E543E]">
                Shared to
              </span>
              <div className="flex items-center -space-x-2">
                {sharedParticipants.map((participant) => (
                  <button
                    key={participant.id}
                    type="button"
                    onClick={() => onOpenProfile(participant.id)}
                    title={`${participant.name} (${participant.primaryCraft})`}
                    aria-label={`${participant.name}'s profile`}
                    className="w-9 h-9 rounded-full border-2 border-[#F5E9C8] flex items-center justify-center text-xs font-bold cursor-pointer hover:scale-105 transition-transform"
                    style={{
                      backgroundColor: participant.avatarBg,
                      color: participant.avatarText,
                    }}
                  >
                    {participant.avatarInitials}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleCopyProjectLink}
            aria-label={copiedProjectLink ? 'Project link copied' : 'Share project link'}
            title={copiedProjectLink ? 'Copied link!' : 'Copy project link'}
            className="inline-flex items-center gap-1.5 h-10 px-3 rounded-full bg-[#EADCB8] hover:bg-[#DFCE9F] text-[#111111] transition-colors cursor-pointer text-xs font-semibold"
          >
            {copiedProjectLink ? (
              <>
                <Check className="w-4 h-4 text-[#1B4D32]" strokeWidth={2.2} aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <Share className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Split Screen: Left 60% (7 cols) / Right 40% (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* LEFT SIDE: Work Showcase, Description & Progress Updates */}
        <div className="lg:col-span-7 min-w-0 space-y-6">
          <div className="bg-[#FBF5E3] rounded-[28px] p-5 sm:p-7 border border-[#E2D4AE] space-y-6 min-w-0">
            {hasImage && (
              <div className="space-y-3">
                {/* Minimal Pinning Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7B7058]">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#D96B43]" aria-hidden="true" />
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
                      className="px-3 py-1 rounded-full bg-[#EFE3C2] border border-[#DFCE9F] text-[#111111] hover:border-[#111111] font-medium cursor-pointer transition-colors"
                    >
                      {showPins
                        ? `Hide pins (${pinnedItems.length})`
                        : `Show pins (${pinnedItems.length})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLightboxSrc(project.imageUrl || null)}
                      aria-label="Inspect image fullscreen"
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EFE3C2] border border-[#DFCE9F] text-[#111111] hover:border-[#111111] font-medium cursor-pointer transition-colors"
                    >
                      <Maximize2 className="w-3 h-3" aria-hidden="true" />
                      <span>Expand</span>
                    </button>
                  </div>
                </div>

                {/* Interactive Pin Canvas */}
                <div
                  onClick={handleImageClick}
                  className={`relative select-none ${
                    showPins && !isCreator ? 'cursor-crosshair' : 'cursor-default'
                  }`}
                >
                  <div
                    className={`rounded-[20px] overflow-hidden border border-[#E2D4AE] ${craftTheme.cardTint}`}
                  >
                    <img
                      src={project.imageUrl}
                      alt={project.title}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      onError={() => setImageFailed(true)}
                      className="w-full h-auto block object-cover"
                    />
                  </div>

                  {/* Existing Numbered Pins */}
                  {showPins &&
                    pinnedItems.map((fb) => {
                      if (!fb.pin) return null;
                      const num = pinNumberMap.get(fb.id) || 1;
                      const reviewer = userMap.get(fb.reviewerId);
                      const isActive = activeFeedbackId === fb.id;
                      const pinColor =
                        fb.mark === 'improved'
                          ? 'bg-[#2E6F4E] text-white'
                          : fb.mark === 'helpful'
                          ? 'bg-[#4A4231] text-white'
                          : 'bg-[#D96B43] text-white';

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
                          className={`group/pin absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-2 border-[#FBF5E3] flex items-center justify-center text-xs font-bold font-mono tabular-nums transition-transform cursor-pointer ${pinColor} ${
                            isActive
                              ? 'scale-125 ring-2 ring-[#111111] z-20'
                              : 'hover:scale-110 z-10'
                          }`}
                        >
                          {num}
                          <span className="hidden sm:block pointer-events-none opacity-0 group-hover/pin:opacity-100 transition-opacity absolute left-1/2 -translate-x-1/2 bottom-9 w-48 rounded-2xl bg-[#111111] text-[#FBF5E3] text-[11px] font-sans font-normal p-3 text-left z-30">
                            <span className="block font-semibold">
                              {reviewer?.name || 'Reviewer'}
                            </span>
                            <span className="block text-[#D8CCA8] line-clamp-2 mt-0.5">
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
                      className="absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#111111] text-white border-2 border-[#FBF5E3] ring-2 ring-[#111111] flex items-center justify-center z-20"
                    >
                      <Plus className="w-4 h-4" />
                    </div>
                  )}
                </div>

                {draftPin && (
                  <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-full bg-[#EFE3C2] border border-[#DFCE9F] text-xs text-[#111111]">
                    <span className="font-medium">
                      Pin placed on image—write your feedback in the box and submit.
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => textareaRef.current?.focus()}
                        className="font-semibold text-[#111111] underline cursor-pointer lg:hidden"
                      >
                        Write Note
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftPin(null)}
                        className="text-[#5E543E] hover:text-[#111111] font-medium cursor-pointer"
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
              <div className="rounded-[20px] bg-[#171511] text-[#F5E9C8] p-5 overflow-x-auto">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#C8BC9E] mb-3">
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
              <div className="rounded-[20px] bg-[#EFE3C2]/70 border border-[#DFCE9F] p-5 sm:p-6">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1B4D32] mb-2.5">
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>Copy &amp; Writeup Excerpt</span>
                </div>
                <div className="text-[15px] leading-[1.65] text-[#2F2A20] whitespace-pre-line">
                  {project.writingExcerpt}
                </div>
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h1 className="font-display text-2xl sm:text-4xl font-medium text-[#111111] tracking-[-0.025em] leading-[1.08] [text-wrap:balance] break-words min-w-0">
                  {project.title}
                </h1>
                <CraftTag craft={project.craft} size="md" />
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2.5 text-sm text-[#7B7058]">
                {author && (
                  <button
                    type="button"
                    onClick={() => onOpenProfile(author.id)}
                    className="inline-flex items-center gap-2 font-semibold text-[#111111] hover:underline cursor-pointer"
                  >
                    <span
                      className="w-6 h-6 rounded-full inline-flex items-center justify-center text-[11px] font-bold"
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
                      className="inline-flex items-center gap-1 font-semibold text-[#111111] underline underline-offset-4 hover:opacity-75"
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
                <p className="text-[15px] text-[#2F2A20] leading-[1.65] whitespace-pre-line break-words">
                  {project.description}
                </p>

                {isCreator && (
                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      disabled={improvingDesc}
                      onClick={handleImproveDescription}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] underline underline-offset-4 hover:opacity-75 disabled:opacity-50 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {improvingDesc ? 'Improving description...' : 'Improve description with AI'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError('');
                        setConfirmingDelete(true);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C] hover:opacity-75 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete project</span>
                    </button>
                  </div>
                )}

                {descAiError && (
                  <p className="text-xs text-[#B91C1C]">{descAiError}</p>
                )}

                {descSuggestion && (
                  <div className="rounded-2xl bg-[#EFE3C2]/70 border border-[#DFCE9F] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111]">
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Suggested Description</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setDescSuggestion(null)}
                        className="text-xs text-[#5E543E] hover:text-[#111111] cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                    <p className="text-sm text-[#111111] leading-relaxed">
                      {descSuggestion.improvedDescription}
                    </p>
                    {descSuggestion.tips.length > 0 && (
                      <ul className="space-y-1 text-xs text-[#5E543E] list-disc pl-4">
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
                        className="px-4 py-1.5 text-xs font-semibold text-white bg-[#111111] rounded-full hover:bg-[#2A261E] disabled:opacity-50 cursor-pointer"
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
                <div className="mt-6 pt-5 border-t border-[#E2D4AE] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#7B7058]">
                      <span className="font-semibold text-[#111111]">
                        Tagged reviewers:
                      </span>
                      {project.taggedReviewerIds && project.taggedReviewerIds.length > 0 ? (
                        project.taggedReviewerIds.map((uid) => {
                          const u = userMap.get(uid);
                          if (!u) return null;
                          return (
                            <span
                              key={uid}
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EFE3C2] border border-[#DFCE9F] text-[#111111] font-semibold"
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
                                  className="hover:opacity-60 cursor-pointer"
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
                          className="max-w-full text-xs text-[#111111] bg-[#EFE3C2] border border-[#DFCE9F] rounded-full px-3 py-1.5 focus:outline-none focus:border-[#111111]"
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
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#111111] underline underline-offset-4 hover:opacity-75 disabled:opacity-50 cursor-pointer whitespace-nowrap"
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
                    <p className="text-xs text-[#B91C1C]">{reviewerAiError}</p>
                  )}

                  {isCreator && reviewerSuggestions.length > 0 && (
                    <div className="rounded-2xl bg-[#EFE3C2]/65 border border-[#DFCE9F] divide-y divide-[#DFCE9F]">
                      {reviewerSuggestions.map((sug) => {
                        const u = userMap.get(sug.userId);
                        if (!u) return null;
                        const isTagged = (project.taggedReviewerIds || []).includes(u.id);
                        return (
                          <div
                            key={u.id}
                            className="p-3.5 flex items-start justify-between gap-3"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span
                                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5"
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
                                    className="text-xs font-bold text-[#111111] hover:underline cursor-pointer"
                                  >
                                    {u.name}
                                  </button>
                                  <LevelBadge level={sug.level} />
                                  <button
                                    type="button"
                                    onClick={() => onOpenProfile(u.id)}
                                    className="text-[11px] font-semibold text-[#111111] underline cursor-pointer"
                                  >
                                    View profile
                                  </button>
                                </div>
                                <p className="text-xs text-[#5E543E] mt-0.5 leading-snug">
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
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Dedicated Progress Updates (Before & After) Section */}
          <section className="bg-[#FBF5E3] rounded-[28px] p-5 sm:p-7 border border-[#E2D4AE] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#111111] tracking-tight">
                  Progress Updates
                </h2>
                <p className="text-xs text-[#7B7058] mt-0.5">
                  Before &amp; after iterations showing how feedback shaped the work.
                </p>
              </div>
              {isCreator && !showUpdateForm && (
                <button
                  type="button"
                  onClick={() => setShowUpdateForm(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#111111] rounded-full hover:bg-[#2A261E] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Post Update</span>
                </button>
              )}
            </div>

            {isCreator && showUpdateForm && (
              <form
                onSubmit={handleUpdateSubmit}
                className="rounded-2xl bg-[#EFE3C2]/65 border border-[#DFCE9F] p-4 space-y-3.5"
              >
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    What did you change based on the feedback?
                  </label>
                  <textarea
                    rows={2}
                    value={updateNote}
                    onChange={(e) => setUpdateNote(e.target.value)}
                    placeholder="e.g., Increased CTA button contrast and simplified the secondary action..."
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-[#DFCE9F] bg-[#FBF5E3] text-sm text-[#111111] focus:outline-none focus:border-[#111111] resize-none"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-[#111111]">
                        Updated Image URL (Optional)
                      </span>
                      <label className="inline-flex items-center gap-1 text-xs text-[#111111] underline cursor-pointer font-semibold">
                        <Upload className="w-3 h-3" />
                        <span>Upload</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleUpdateFile}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    <input
                      type="text"
                      value={updateImageUrl}
                      onChange={(e) => {
                        setPendingUpdateFile(null);
                        setUpdateImageUrl(e.target.value);
                      }}
                      placeholder={
                        pendingUpdateFile
                          ? `${pendingUpdateFile.name} (uploads when you publish)`
                          : 'https:// image URL or upload a file (max 5 MB)'
                      }
                      className="w-full px-3 py-2 rounded-full border border-[#DFCE9F] bg-[#FBF5E3] text-xs text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#111111] mb-1">
                      Link Helpful Review (Optional)
                    </label>
                    <select
                      value={linkedFeedbackId}
                      onChange={(e) => setLinkedFeedbackId(e.target.value)}
                      className="w-full px-3 py-2 rounded-full border border-[#DFCE9F] text-xs text-[#111111] bg-[#FBF5E3] focus:outline-none focus:border-[#111111]"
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

                {updateError && (
                  <p role="alert" className="text-xs text-[#B91C1C] font-medium">
                    {updateError}
                  </p>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowUpdateForm(false)}
                    className="px-4 py-2 text-xs font-semibold text-[#5E543E] hover:text-[#111111] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={postingUpdate}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#111111] rounded-full hover:bg-[#2A261E] cursor-pointer"
                  >
                    {postingUpdate
                      ? pendingUpdateFile
                        ? 'Uploading image...'
                        : 'Saving...'
                      : 'Publish Update'}
                  </button>
                </div>
              </form>
            )}

            {project.updates.length === 0 ? (
              <div className="rounded-2xl bg-[#EFE3C2]/50 border border-[#E2D4AE] px-4 py-4 text-xs text-[#7B7058]">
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
                      className="rounded-2xl bg-[#EFE3C2]/55 border border-[#DFCE9F] p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#1B4D32] bg-[#DCE8DC] border border-[#C2D6C3] px-2.5 py-0.5 rounded-full">
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Iteration Posted</span>
                        </span>
                        <span className="text-[#7B7058] tabular-nums">
                          {formatShortDate(upd.createdAt)}
                        </span>
                      </div>
                      <p className="text-[15px] text-[#2F2A20] leading-[1.65]">
                        {upd.note}
                      </p>
                      {linked && linkedAuthor && (
                        <div className="text-xs text-[#5E543E] bg-[#FBF5E3] rounded-xl px-3 py-2 border border-[#E2D4AE]">
                          Inspired by{' '}
                          <button
                            type="button"
                            onClick={() => onOpenProfile(linkedAuthor.id)}
                            className="font-semibold text-[#111111] hover:underline cursor-pointer"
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
                          className="block w-full aspect-[16/9] rounded-xl overflow-hidden bg-[#FBF5E3] border border-[#E2D4AE] cursor-pointer"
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
          <div className="bg-[#F6EAE0] rounded-[26px] p-5 sm:p-6 border border-[#E5CEBB] space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#8C3B1E]">
              <span className="inline-flex flex-col items-center shrink-0" aria-hidden="true">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32]" />
                <span className="w-[1.5px] h-3.5 bg-[#8C3B1E]/60" />
              </span>
              <span>Feedback question</span>
            </div>
            <p className="font-display text-xl font-semibold text-[#111111] tracking-tight leading-snug">
              {project.pinnedQuestion}
            </p>
          </div>

          {/* Middle: Reviewer Structured Feedback Form OR Creator Reply Form */}
          <form
            onSubmit={handleFeedbackSubmit}
            className="bg-[#FBF5E3] rounded-[26px] p-5 sm:p-6 border border-[#E2D4AE] space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="feedback-body"
                className="font-display text-lg font-semibold text-[#111111] tracking-tight"
              >
                {isCreator ? 'Add a Comment or Reply' : 'Leave Structured Feedback'}
              </label>
              <span className="text-xs text-[#7B7058]">
                {isCreator ? 'Author' : project.craft}
              </span>
            </div>

            {!isCreator && draftPin && (
              <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-full bg-[#EFE3C2] border border-[#DFCE9F] text-xs text-[#111111]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <MapPin className="w-3.5 h-3.5 text-[#D96B43]" strokeWidth={2} aria-hidden="true" />
                  <span>Pinned to image spot ({draftPin.x}%, {draftPin.y}%)</span>
                </span>
                <button
                  type="button"
                  onClick={() => setDraftPin(null)}
                  className="text-[#111111] underline font-semibold cursor-pointer"
                >
                  Clear pin
                </button>
              </div>
            )}

            <div className="relative">
              <textarea
                ref={textareaRef}
                id="feedback-body"
                rows={isCreator ? 3 : 4}
                value={body}
                onChange={(e) => {
                  const next = e.target.value;
                  setBody(next);
                  detectMentionAtCursor(next, e.target.selectionStart);
                }}
                onClick={(e) =>
                  detectMentionAtCursor(
                    e.currentTarget.value,
                    e.currentTarget.selectionStart
                  )
                }
                onKeyDown={(e) => {
                  if (!mentionMatch || mentionCandidates.length === 0) return;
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
                placeholder={
                  isCreator
                    ? 'Reply to a reviewer (type @ to mention), or add context...'
                    : 'What works? What would you change? (Type @ to mention someone)'
                }
                className="w-full px-4 py-3 rounded-2xl bg-[#F5E9C8]/55 border border-[#DFCE9F] text-[15px] leading-[1.65] text-[#2F2A20] placeholder:text-[#7B7058] focus:bg-white focus:outline-none focus:border-[#111111] resize-y"
              />

              {mentionMatch && mentionCandidates.length > 0 && (
                <div
                  role="listbox"
                  aria-label="Mention a user"
                  className="absolute left-0 right-0 mt-1 bg-[#FBF5E3] rounded-2xl border border-[#111111] overflow-hidden z-30 divide-y divide-[#E7DAB7] shadow-md"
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
                      className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                        idx === mentionIndex
                          ? 'bg-[#EFE3C2] text-[#111111]'
                          : 'bg-[#FBF5E3] hover:bg-[#F5E9C8] text-[#111111]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0"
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
                      <span className="text-[#7B7058] shrink-0">
                        {candidate.primaryCraft}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {!isCreator && (
              !showNextStep ? (
                <button
                  type="button"
                  onClick={() => setShowNextStep(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5E543E] hover:text-[#111111] cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add suggested next step</span>
                </button>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="feedback-next-step"
                      className="text-xs font-semibold text-[#111111]"
                    >
                      One Suggested Next Step (Optional)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowNextStep(false);
                        setNextStep('');
                      }}
                      className="text-xs text-[#7B7058] hover:text-[#111111] cursor-pointer"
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
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#F5E9C8]/55 border border-[#DFCE9F] text-[14px] leading-relaxed text-[#2F2A20] placeholder:text-[#7B7058] focus:bg-white focus:outline-none focus:border-[#111111] resize-none"
                  />
                </div>
              )
            )}

            {formError && <p className="text-xs text-[#B91C1C] font-medium">{formError}</p>}

            <div className="pt-1 space-y-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full px-5 py-3 text-sm font-semibold text-white bg-[#111111] rounded-full hover:bg-[#2A261E] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {currentUser
                  ? submitting
                    ? 'Posting...'
                    : isCreator
                    ? 'Post Comment'
                    : 'Submit Feedback'
                  : 'Sign In to Submit'}
              </button>
              <div className="text-xs text-[#7B7058] text-center truncate">
                {currentUser
                  ? `Posting as ${currentUser.name}`
                  : 'Sign in required to post'}
              </div>
            </div>
          </form>

          {/* Bottom: Existing Feedback & Comments */}
          <section className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2.5">
                <h2 className="font-display text-base font-semibold text-[#111111] tracking-tight tabular-nums">
                  Feedback &amp; Comments ({projectFeedback.filter((f) => !f.hidden).length})
                </h2>
                {isCreator && unmarkedCount > 0 && (
                  <span className="text-xs font-semibold text-[#D96B43] tabular-nums">
                    · {unmarkedCount} to mark
                  </span>
                )}
              </div>
              {isCreator && hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHidden((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#5E543E] hover:text-[#111111] cursor-pointer"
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
              <div className="bg-[#FBF5E3] rounded-[26px] p-6 text-center border border-[#E2D4AE]">
                <p className="font-display text-base font-semibold text-[#111111]">
                  No reviews yet
                </p>
                <p className="text-xs text-[#7B7058] mt-1">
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
                    className={`bg-[#FBF5E3] rounded-[26px] p-5 border transition-colors space-y-3 ${
                      fb.hidden
                        ? 'opacity-65 border-[#E2D4AE]'
                        : isHighlighted
                        ? 'border-[#111111]'
                        : fb.mark === 'improved'
                        ? 'border-[#2E6F4E]'
                        : isAuthorComment
                        ? 'bg-[#EFE3C2]/65 border-[#DFCE9F]'
                        : 'border-[#E2D4AE]'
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
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D96B43] hover:bg-[#C85A32] text-white text-[11px] font-bold font-mono tabular-nums cursor-pointer transition-colors"
                            >
                              <MapPin className="w-2.5 h-2.5" strokeWidth={2.2} aria-hidden="true" />
                              <span>#{pinNumber}</span>
                            </button>
                          )}
                          {reviewer && (
                            <button
                              type="button"
                              onClick={() => onOpenProfile(reviewer.id)}
                              className="text-sm font-bold text-[#111111] hover:underline cursor-pointer"
                            >
                              {reviewer.name}
                            </button>
                          )}
                          {isAuthorComment ? (
                            <span className="text-[11px] font-semibold text-[#111111] bg-[#EFE3C2] border border-[#DFCE9F] px-2.5 py-0.5 rounded-full">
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
                                <span className="text-[11px] font-semibold text-[#784708] bg-[#F4DFB0] border border-[#E5C98B] px-2.5 py-0.5 rounded-full">
                                  Founding
                                </span>
                              )}
                            </>
                          )}
                        </div>
                        <div className="text-xs text-[#7B7058] mt-1 tabular-nums">
                          {formatShortDate(fb.createdAt)}
                          {fb.hidden && ' · Hidden'}
                          {fb.checkedByTeam && (
                            <span
                              className="ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold text-[#4A4231] bg-[#E8DCBA] border border-[#D8C9A2]"
                              title="Demo feedback written and checked by the Show Your Work team"
                            >
                              Checked by team
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Verified Creator Mark Badge */}
                      {fb.mark === 'improved' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#DCE8DC] border border-[#C2D6C3] text-[#1B4D32] whitespace-nowrap shrink-0">
                          <Sparkles className="w-3 h-3" aria-hidden="true" />
                          <span>Improved My Work · +2 pts</span>
                        </span>
                      )}
                      {fb.mark === 'helpful' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E8DCBA] border border-[#D8C9A2] text-[#4A4231] whitespace-nowrap shrink-0">
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Was Helpful · +1 pt</span>
                        </span>
                      )}
                    </div>

                    {/* Critique / Comment Body with Safe Highlighted @Mentions */}
                    {fb.body && (
                      <p className="text-[15px] text-[#2F2A20] leading-[1.65] whitespace-pre-line break-words">
                        {renderTextWithMentions(fb.body, users, onOpenProfile)}
                      </p>
                    )}

                    {/* Suggested Next Step (only for reviewer feedback) */}
                    {!isAuthorComment && fb.nextStep && (
                      <div className="rounded-2xl bg-[#EFE3C2]/65 px-4 py-3 text-[14px] text-[#2F2A20] leading-relaxed break-words flex items-start gap-2.5">
                        <span className="inline-flex flex-col items-center pt-1 shrink-0" aria-hidden="true">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#111111]" />
                          <span className="w-[1px] h-4 bg-[#111111]/60" />
                        </span>
                        <div>
                          <span className="font-semibold text-[#111111]">Next step: </span>
                          <span className="text-[#3F392C]">{fb.nextStep}</span>
                        </div>
                      </div>
                    )}

                    {/* Creator's Mark Action Buttons (PRD Spec: Outline Was Helpful + Solid Emerald Improved My Work) */}
                    {canCreatorMark && (
                      <div className="pt-3 border-t border-[#E2D4AE] flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          disabled={markingId === fb.id}
                          onClick={() => handleMark(fb.id, 'helpful')}
                          className="px-4 py-1.5 text-xs font-semibold rounded-full bg-[#DFE8EE]/85 text-[#1E3A5F] border border-[#C7D6E0] hover:bg-[#D1DEE8] hover:border-[#1E3A5F] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          Was Helpful (+1 pt)
                        </button>
                        <button
                          type="button"
                          disabled={markingId === fb.id}
                          onClick={() => handleMark(fb.id, 'improved')}
                          className="px-4 py-1.5 text-xs font-semibold rounded-full bg-[#2E6F4E] text-white hover:bg-[#23573D] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          Improved My Work (+2 pts)
                        </button>
                      </div>
                    )}

                    {/* Compact Footer Controls */}
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-3 text-xs text-[#7B7058]">
                      <div className="flex items-center gap-3">
                        {reviewer && reviewer.id !== currentUser?.id && (
                          <button
                            type="button"
                            onClick={() => handleReplyToUser(reviewer)}
                            className="inline-flex items-center gap-1 hover:text-[#111111] font-medium cursor-pointer"
                          >
                            <AtSign className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Reply</span>
                          </button>
                        )}

                        {isCreator && (
                          <button
                            type="button"
                            onClick={() => onToggleHide(fb.id, !fb.hidden)}
                            className="inline-flex items-center gap-1 hover:text-[#111111] cursor-pointer"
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
                            className="inline-flex items-center gap-1 text-[#B91C1C] hover:opacity-80 disabled:opacity-50 cursor-pointer"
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
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#7B7058] hover:text-[#111111] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          <span>Undo mark</span>
                        </button>
                      )}
                    </div>

                    {/* Inline Report Picker */}
                    {reportingId === fb.id && (
                      <div className="p-3.5 rounded-2xl bg-[#FBF0EC] border border-[#E8BEB0] space-y-2">
                        <label className="block text-xs font-semibold text-[#111111]">
                          Reason for report
                        </label>
                        <select
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-full border border-[#DFCE9F] text-xs bg-white text-[#111111]"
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
                            className="px-3 py-1 text-xs text-[#5E543E] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReportSubmit(fb.id)}
                            className="px-3.5 py-1 text-xs font-semibold text-white bg-[#B91C1C] rounded-full cursor-pointer"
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
          className="fixed inset-0 z-50 bg-[#171511]/90 flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxSrc(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            aria-label="Close fullscreen view"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white hover:bg-white/25 inline-flex items-center justify-center cursor-pointer z-20"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxSrc}
            alt={project.title}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-2xl object-contain block"
          />
        </div>
      )}
      {confirmingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#171511]/50 backdrop-blur-[2px] p-0 sm:p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-project-title"
          aria-describedby="delete-project-desc"
        >
          <div className="bg-[#FBF5E3] rounded-t-[26px] sm:rounded-[26px] max-w-md w-full p-5 sm:p-6 shadow-xl border border-[#E2D4AE] space-y-4">
            <div>
              <h2 id="delete-project-title" className="font-display text-lg font-semibold text-[#111111] tracking-tight">
                Delete “{project.title}”?
              </h2>
              <p id="delete-project-desc" className="text-sm text-[#5E543E] mt-1.5">
                This removes the project for everyone. Reviewers keep the points they earned from it.
              </p>
            </div>
            {deleteError && (
              <p role="alert" className="text-sm text-[#B91C1C] font-medium">
                {deleteError}
              </p>
            )}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmingDelete(false)}
                className="px-4 py-2 text-sm font-semibold rounded-full text-[#111111] bg-[#F5E9C8] border border-[#D4C49B] hover:border-[#111111] disabled:opacity-50 cursor-pointer"
                autoFocus
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#B91C1C] rounded-full hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete project'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
