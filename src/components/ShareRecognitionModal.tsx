import React, { useMemo, useState } from 'react';
import { Award, Check, Copy, Download, Link2, Sparkles, X } from 'lucide-react';
import {
  AchievementTone,
  LEVEL_THEME,
  ReviewerAchievement,
  ReviewerSummary,
  User,
} from '../types';
import { getRecognitionStatement } from '../utils/reputation';

interface ShareRecognitionModalProps {
  user: User;
  summary: ReviewerSummary;
  isOwnProfile: boolean;
  achievement?: ReviewerAchievement | null;
  onClose: () => void;
}

const TONE_PALETTE: Record<
  AchievementTone,
  { bg: string; fg: string; classBg: string; classFg: string }
> = {
  sky: {
    bg: '#E0F2FE',
    fg: '#0369A1',
    classBg: 'bg-[#E0F2FE]',
    classFg: 'text-[#0369A1]',
  },
  emerald: {
    bg: '#DCFCE7',
    fg: '#15803D',
    classBg: 'bg-[#DCFCE7]',
    classFg: 'text-[#15803D]',
  },
  purple: {
    bg: '#F3E8FF',
    fg: '#7E22CE',
    classBg: 'bg-[#F3E8FF]',
    classFg: 'text-[#7E22CE]',
  },
  gold: {
    bg: '#FEF3C7',
    fg: '#B45309',
    classBg: 'bg-[#FEF3C7]',
    classFg: 'text-[#B45309]',
  },
  indigo: {
    bg: '#EEF2FF',
    fg: '#4338CA',
    classBg: 'bg-[#EEF2FF]',
    classFg: 'text-[#4338CA]',
  },
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currY = y;

  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, currY);
      line = words[i];
      currY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currY);
    currY += lineHeight;
  }
  return currY;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function ShareRecognitionModal({
  user,
  summary,
  isOwnProfile,
  achievement = null,
  onClose,
}: ShareRecognitionModalProps) {
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const profileUrl = useMemo(() => {
    if (typeof window === 'undefined') return `#profile/${user.id}`;
    return `${window.location.origin}/#profile/${user.id}`;
  }, [user.id]);

  const defaultCopy = useMemo(
    () => getRecognitionStatement(user.name, summary, 'third-person'),
    [user.name, summary]
  );

  const badgeTitle = achievement
    ? achievement.badgeLabel || achievement.title
    : defaultCopy.tierTitle;
  const heroHeadline = achievement?.shareHeadline || defaultCopy.headline;
  const subline = defaultCopy.subline;

  const badgeStyle = useMemo(() => {
    if (achievement) {
      return TONE_PALETTE[achievement.tone];
    }
    const levelTheme = LEVEL_THEME[summary.topCraft.level];
    const hexMap = {
      Expert: { bg: '#FEF3C7', fg: '#B45309' },
      Trusted: { bg: '#F3E8FF', fg: '#7E22CE' },
      Rising: { bg: '#E0F2FE', fg: '#0369A1' },
      New: { bg: '#F3F4F6', fg: '#4B5563' },
    }[summary.topCraft.level];

    return {
      bg: hexMap.bg,
      fg: hexMap.fg,
      classBg: levelTheme.bg,
      classFg: levelTheme.text,
    };
  }, [achievement, summary.topCraft.level]);

  const shareText = useMemo(() => {
    const people = summary.uniqueCreatorsHelped;
    const peopleWord = people === 1 ? 'person' : 'people';

    if (achievement) {
      const impact =
        people > 0
          ? `${people} ${peopleWord} got their projects to a better place as a result of my reviews`
          : `${summary.totalMarkedCount} reviews marked helpful by creators`;
      return `Unlocked “${achievement.title}” on Show Your Work — ${impact} (${summary.totalPoints} verified pts). View my verified critique profile: ${profileUrl}`;
    }

    if (summary.improvedCount > 0 && people > 0) {
      return `Recognized as ${defaultCopy.tierTitle} on Show Your Work — ${people} ${peopleWord} got their projects to a better place as a result of my reviews (${summary.totalMarkedCount} marked reviews, ${summary.totalPoints} pts). View my verified critique profile: ${profileUrl}`;
    }

    if (summary.totalMarkedCount > 0 && people > 0) {
      return `${people} ${peopleWord} found my reviews helpful on Show Your Work (${summary.totalMarkedCount} marked reviews). View my verified critique profile: ${profileUrl}`;
    }

    return `Reviewing work on Show Your Work — verified critique reputation earned strictly from creators. ${profileUrl}`;
  }, [achievement, defaultCopy.tierTitle, summary, profileUrl]);

  async function handleCopyText() {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2200);
    } catch {
      // Clipboard blocked in restricted context
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(profileUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Clipboard blocked in restricted context
    }
  }

  function handleDownloadPng() {
    setDownloading(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 630;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#F8F9FA';
      ctx.fillRect(0, 0, 1200, 630);

      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, 48, 48, 1104, 534, 28);
      ctx.fill();
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#4F46E5';
      drawRoundedRect(ctx, 96, 92, 34, 34, 8);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(105, 110);
      ctx.lineTo(111, 116);
      ctx.lineTo(122, 103);
      ctx.stroke();

      ctx.fillStyle = '#111827';
      ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('Show Your Work', 144, 117);

      ctx.fillStyle = '#6B7280';
      ctx.font = '500 18px "Plus Jakarta Sans", system-ui, sans-serif';
      const badgeRight = achievement
        ? 'Verified Reviewer Badge'
        : 'Verified Critique Reputation';
      const rightMetrics = ctx.measureText(badgeRight);
      ctx.fillText(badgeRight, 1104 - rightMetrics.width, 117);

      ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
      const levelTextWidth = ctx.measureText(badgeTitle).width;
      ctx.fillStyle = badgeStyle.bg;
      drawRoundedRect(ctx, 96, 168, levelTextWidth + 40, 40, 20);
      ctx.fill();
      ctx.fillStyle = badgeStyle.fg;
      ctx.fillText(badgeTitle, 116, 194);

      ctx.fillStyle = '#111827';
      ctx.font = '700 38px "Plus Jakarta Sans", system-ui, sans-serif';
      const nextY = wrapCanvasText(ctx, heroHeadline, 96, 266, 1008, 50);

      ctx.fillStyle = '#6B7280';
      ctx.font = '500 21px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(subline, 96, Math.max(nextY + 12, 376));

      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(96, 446);
      ctx.lineTo(1104, 446);
      ctx.stroke();

      ctx.fillStyle = user.avatarBg;
      drawRoundedRect(ctx, 96, 476, 60, 60, 16);
      ctx.fill();
      ctx.fillStyle = user.avatarText;
      ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
      const initW = ctx.measureText(user.avatarInitials).width;
      ctx.fillText(user.avatarInitials, 96 + (60 - initW) / 2, 514);

      ctx.fillStyle = '#111827';
      ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(user.name, 174, 502);
      ctx.fillStyle = '#6B7280';
      ctx.font = '400 18px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(user.role, 174, 530);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#10B981';
      ctx.font = '700 32px "JetBrains Mono", monospace';
      ctx.fillText(`${summary.totalPoints} pts`, 1104, 504);
      ctx.fillStyle = '#6B7280';
      ctx.font = '500 16px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(
        `${summary.uniqueCreatorsHelped} ${
          summary.uniqueCreatorsHelped === 1 ? 'person' : 'people'
        } helped`,
        1104,
        532
      );
      ctx.textAlign = 'left';

      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const slug = user.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const badgeSlug = achievement ? `-${achievement.id}` : '-recognition';
      link.download = `show-your-work-${slug || 'reviewer'}${badgeSlug}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#111827]/40 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-recognition-title"
    >
      <div className="bg-white rounded-t-2xl sm:rounded-2xl max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-xl border border-[#E5E7EB]">
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-[#E5E7EB] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="share-recognition-title"
              className="text-lg sm:text-xl font-bold text-[#111827] tracking-tight"
            >
              {achievement
                ? `Share “${achievement.title}” Badge`
                : isOwnProfile
                ? 'Share Your Reviewer Recognition'
                : `Share ${user.name}’s Impact`}
            </h2>
            <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
              Download as a card image or copy ready-to-share text for LinkedIn, X, or your portfolio.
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

        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5 bg-[#F8F9FA]">
          {/* Shareable Card Preview */}
          <div className="bg-white rounded-2xl p-5 sm:p-7 border border-[#E5E7EB] shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-[#111827]">
                <span className="w-5 h-5 rounded-md bg-[#4F46E5] text-white inline-flex items-center justify-center">
                  <Check className="w-3 h-3" aria-hidden="true" />
                </span>
                <span>Show Your Work</span>
              </span>
              <span className="text-xs text-[#6B7280]">
                {achievement
                  ? 'Verified Reviewer Badge'
                  : 'Verified Critique Reputation'}
              </span>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full font-semibold px-3 py-1 text-xs ${badgeStyle.classBg} ${badgeStyle.classFg}`}
                >
                  <Award className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{badgeTitle}</span>
                </span>
                {summary.isFoundingReviewer &&
                  achievement?.id !== 'founding' && (
                    <span className="inline-flex items-center gap-1 rounded-full font-semibold px-2.5 py-1 text-xs bg-[#FEF3C7] text-[#B45309]">
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                      <span>Founding Reviewer</span>
                    </span>
                  )}
              </div>

              <p className="text-xl sm:text-2xl font-bold text-[#111827] tracking-tight leading-snug [text-wrap:balance]">
                {heroHeadline}
              </p>

              <p className="text-xs sm:text-sm text-[#6B7280]">{subline}</p>
            </div>

            <div className="pt-4 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0"
                  style={{
                    backgroundColor: user.avatarBg,
                    color: user.avatarText,
                  }}
                >
                  {user.avatarInitials}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#111827] truncate">
                    {user.name}
                  </div>
                  <div className="text-xs text-[#6B7280] truncate">
                    {user.role}
                  </div>
                </div>
              </div>

              <div className="text-left sm:text-right tabular-nums">
                <div className="text-lg font-bold text-[#10B981] font-mono">
                  {summary.totalPoints} pts
                </div>
                <div className="text-xs text-[#6B7280]">
                  {summary.uniqueCreatorsHelped}{' '}
                  {summary.uniqueCreatorsHelped === 1 ? 'person' : 'people'}{' '}
                  helped
                </div>
              </div>
            </div>
          </div>

          {/* Ready-to-Paste Post Copy */}
          <div className="bg-white rounded-xl p-4 border border-[#E5E7EB] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#111827]">
                Ready-to-share summary
              </span>
              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA] cursor-pointer"
              >
                {copiedText ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#10B981]" />
                    <span className="text-[#10B981]">Copied text</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy text</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-xs text-[#6B7280] leading-relaxed break-words">
              {shareText}
            </p>
          </div>
        </div>

        <div className="px-4 py-3.5 sm:px-6 border-t border-[#E5E7EB] bg-white flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-[#111827] bg-white border border-[#D1D5DB] rounded-full hover:bg-[#F8F9FA] transition-colors cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-4 h-4 text-[#10B981]" />
                <span className="text-[#10B981]">Profile link copied</span>
              </>
            ) : (
              <>
                <Link2 className="w-4 h-4" />
                <span>Copy Profile Link</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#4F46E5] rounded-full hover:bg-[#4338CA] transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{downloading ? 'Preparing...' : 'Download Card (PNG)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
