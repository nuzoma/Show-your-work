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
    bg: '#DFE8EE',
    fg: '#1E3A5F',
    classBg: 'bg-[#DFE8EE]',
    classFg: 'text-[#1E3A5F]',
  },
  emerald: {
    bg: '#DCE8DC',
    fg: '#1B4D32',
    classBg: 'bg-[#DCE8DC]',
    classFg: 'text-[#1B4D32]',
  },
  purple: {
    bg: '#E7DDF0',
    fg: '#542D78',
    classBg: 'bg-[#E7DDF0]',
    classFg: 'text-[#542D78]',
  },
  gold: {
    bg: '#F4DFB0',
    fg: '#784708',
    classBg: 'bg-[#F4DFB0]',
    classFg: 'text-[#784708]',
  },
  indigo: {
    bg: '#E3DAC2',
    fg: '#1E1B14',
    classBg: 'bg-[#E3DAC2]',
    classFg: 'text-[#1E1B14]',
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
      Expert: { bg: '#F4DFB0', fg: '#784708' },
      Trusted: { bg: '#E7DDF0', fg: '#542D78' },
      Rising: { bg: '#DFE8EE', fg: '#1E3A5F' },
      New: { bg: '#E8DCBA', fg: '#4A4231' },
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

      ctx.fillStyle = '#F5E9C8';
      ctx.fillRect(0, 0, 1200, 630);

      ctx.fillStyle = '#FBF5E3';
      drawRoundedRect(ctx, 48, 48, 1104, 534, 24);
      ctx.fill();
      ctx.strokeStyle = '#E2D4AE';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#111111';
      drawRoundedRect(ctx, 96, 92, 34, 34, 17);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(105, 110);
      ctx.lineTo(111, 116);
      ctx.lineTo(122, 103);
      ctx.stroke();

      ctx.fillStyle = '#111111';
      ctx.font = '600 22px "Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
      ctx.fillText('Show Your Work', 144, 117);

      ctx.fillStyle = '#5E543E';
      ctx.font = '500 18px "DM Sans", system-ui, sans-serif';
      const badgeRight = achievement
        ? 'Verified Reviewer Badge'
        : 'Verified Critique Reputation';
      const rightMetrics = ctx.measureText(badgeRight);
      ctx.fillText(badgeRight, 1104 - rightMetrics.width, 117);

      ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
      const levelTextWidth = ctx.measureText(badgeTitle).width;
      ctx.fillStyle = badgeStyle.bg;
      drawRoundedRect(ctx, 96, 168, levelTextWidth + 40, 40, 20);
      ctx.fill();
      ctx.fillStyle = badgeStyle.fg;
      ctx.fillText(badgeTitle, 116, 194);

      ctx.fillStyle = '#111111';
      ctx.font = '600 38px "Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
      const nextY = wrapCanvasText(ctx, heroHeadline, 96, 266, 1008, 50);

      ctx.fillStyle = '#5E543E';
      ctx.font = '500 21px "DM Sans", system-ui, sans-serif';
      ctx.fillText(subline, 96, Math.max(nextY + 12, 376));

      ctx.strokeStyle = '#E2D4AE';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(96, 446);
      ctx.lineTo(1104, 446);
      ctx.stroke();

      ctx.fillStyle = user.avatarBg;
      drawRoundedRect(ctx, 96, 476, 60, 60, 30);
      ctx.fill();
      ctx.fillStyle = user.avatarText;
      ctx.font = '700 22px "Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
      const initW = ctx.measureText(user.avatarInitials).width;
      ctx.fillText(user.avatarInitials, 96 + (60 - initW) / 2, 514);

      ctx.fillStyle = '#111111';
      ctx.font = '600 22px "Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
      ctx.fillText(user.name, 174, 502);
      ctx.fillStyle = '#5E543E';
      ctx.font = '400 18px "DM Sans", system-ui, sans-serif';
      ctx.fillText(user.role, 174, 530);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#1B4D32';
      ctx.font = '700 32px "JetBrains Mono", monospace';
      ctx.fillText(`${summary.totalPoints} pts`, 1104, 504);
      ctx.fillStyle = '#5E543E';
      ctx.font = '500 16px "DM Sans", system-ui, sans-serif';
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#171511]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-recognition-title"
    >
      <div className="bg-[#FBF5E3] rounded-t-[28px] sm:rounded-[28px] max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden border border-[#DFCE9F]">
        <div className="px-5 py-4 sm:px-6 border-b border-[#E2D4AE] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="share-recognition-title"
              className="font-display text-lg sm:text-xl font-medium text-[#111111] tracking-tight"
            >
              {achievement
                ? `Share “${achievement.title}” Badge`
                : isOwnProfile
                ? 'Share Your Reviewer Recognition'
                : `Share ${user.name}’s Impact`}
            </h2>
            <p className="text-xs sm:text-sm text-[#5E543E] mt-0.5">
              Download as a card image or copy ready-to-share text for LinkedIn, X, or your portfolio.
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

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5 bg-[#F5E9C8]">
          {/* Shareable Card Preview */}
          <div className="bg-[#FBF5E3] rounded-[24px] p-5 sm:p-7 border border-[#E2D4AE] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-display text-xs font-medium text-[#111111] tracking-tight">
                <span className="w-5 h-5 rounded-full bg-[#111111] text-white inline-flex items-center justify-center">
                  <Check className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                </span>
                <span>Show Your Work</span>
              </span>
              <span className="text-xs text-[#5E543E]">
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
                  <Award className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>{badgeTitle}</span>
                </span>
                {summary.isFoundingReviewer &&
                  achievement?.id !== 'founding' && (
                    <span className="inline-flex items-center gap-1 rounded-full font-semibold px-2.5 py-1 text-xs bg-[#F4DFB0] text-[#784708]">
                      <Sparkles className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                      <span>Founding Reviewer</span>
                    </span>
                  )}
              </div>

              <p className="font-display text-xl sm:text-2xl font-medium text-[#111111] tracking-tight leading-snug [text-wrap:balance]">
                {heroHeadline}
              </p>

              <p className="text-xs sm:text-sm text-[#5E543E]">{subline}</p>
            </div>

            <div className="pt-4 border-t border-[#E2D4AE] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-10 h-10 rounded-full border border-[#DFCE9F] flex items-center justify-center text-xs font-bold shrink-0"
                  style={{
                    backgroundColor: user.avatarBg,
                    color: user.avatarText,
                  }}
                >
                  {user.avatarInitials}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#111111] truncate">
                    {user.name}
                  </div>
                  <div className="text-xs text-[#5E543E] truncate">
                    {user.role}
                  </div>
                </div>
              </div>

              <div className="text-left sm:text-right tabular-nums">
                <div className="text-lg font-bold text-[#1B4D32] font-mono">
                  {summary.totalPoints} pts
                </div>
                <div className="text-xs text-[#5E543E]">
                  {summary.uniqueCreatorsHelped}{' '}
                  {summary.uniqueCreatorsHelped === 1 ? 'person' : 'people'}{' '}
                  helped
                </div>
              </div>
            </div>
          </div>

          {/* Ready-to-Paste Post Copy */}
          <div className="bg-[#EFE3C2]/65 rounded-2xl p-4 border border-[#DFCE9F] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#111111]">
                Ready-to-share summary
              </span>
              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111111] hover:text-[#5E543E] cursor-pointer"
              >
                {copiedText ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#2E6F4E]" strokeWidth={2} />
                    <span className="text-[#1B4D32]">Copied text</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" strokeWidth={2} />
                    <span>Copy text</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-xs text-[#3F392C] leading-relaxed break-words">
              {shareText}
            </p>
          </div>
        </div>

        <div className="px-5 py-4 sm:px-6 border-t border-[#E2D4AE] bg-[#FBF5E3] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-[#111111] bg-[#EFE3C2] border border-[#DFCE9F] rounded-full hover:border-[#111111] transition-colors cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-4 h-4 text-[#2E6F4E]" strokeWidth={2} />
                <span className="text-[#1B4D32]">Profile link copied</span>
              </>
            ) : (
              <>
                <Link2 className="w-4 h-4" strokeWidth={2} />
                <span>Copy Profile Link</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-medium text-white bg-[#111111] rounded-full hover:bg-[#2A261E] transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            <span>{downloading ? 'Preparing...' : 'Download Card (PNG)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
