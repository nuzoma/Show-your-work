import React, { useMemo, useState } from 'react';
import { Award, Check, Copy, Download, Link2, Sparkles, X } from 'lucide-react';
import { LEVEL_THEME, ReviewerSummary, User } from '../types';
import { getRecognitionStatement } from '../utils/reputation';

interface ShareRecognitionModalProps {
  user: User;
  summary: ReviewerSummary;
  isOwnProfile: boolean;
  onClose: () => void;
}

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
  onClose,
}: ShareRecognitionModalProps) {
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const profileUrl = useMemo(() => {
    if (typeof window === 'undefined') return `#profile/${user.id}`;
    return `${window.location.origin}/#profile/${user.id}`;
  }, [user.id]);

  // Share card always uses third-person so it reads naturally on LinkedIn/X/portfolio
  const cardCopy = useMemo(
    () => getRecognitionStatement(user.name, summary, 'third-person'),
    [user.name, summary]
  );

  const levelTheme = LEVEL_THEME[summary.topCraft.level];

  const shareText = useMemo(() => {
    const levelLabel =
      summary.topCraft.level === 'New'
        ? `Reviewer in ${summary.topCraft.craft}`
        : `${summary.topCraft.level} Reviewer in ${summary.topCraft.craft}`;

    if (summary.improvedCount > 0 && summary.uniqueCreatorsHelped > 0) {
      const creatorWord =
        summary.uniqueCreatorsHelped === 1 ? 'creator' : 'creators';
      return `Recognized as an ${levelLabel} on Show Your Work — ${summary.uniqueCreatorsHelped} ${creatorWord} got their work to portfolio-ready standard with my feedback (${summary.totalMarkedCount} marked reviews, ${summary.totalPoints} pts). View my verified critique profile: ${profileUrl}`;
    }

    if (summary.totalMarkedCount > 0 && summary.uniqueCreatorsHelped > 0) {
      const creatorWord =
        summary.uniqueCreatorsHelped === 1 ? 'creator' : 'creators';
      return `${summary.uniqueCreatorsHelped} ${creatorWord} found my reviews helpful on Show Your Work (${summary.totalMarkedCount} marked reviews). View my verified critique profile: ${profileUrl}`;
    }

    return `Reviewing work on Show Your Work — verified critique reputation earned strictly from creators. ${profileUrl}`;
  }, [summary, profileUrl]);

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

      // Soft neutral outer background (#F8F9FA)
      ctx.fillStyle = '#F8F9FA';
      ctx.fillRect(0, 0, 1200, 630);

      // Crisp white card container
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, 48, 48, 1104, 534, 28);
      ctx.fill();
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Top Brand Row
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
      const badgeRight = 'Verified Critique Reputation';
      const rightMetrics = ctx.measureText(badgeRight);
      ctx.fillText(badgeRight, 1104 - rightMetrics.width, 117);

      // Level pill
      const levelBg =
        summary.topCraft.level === 'Expert'
          ? '#FEF3C7'
          : summary.topCraft.level === 'Trusted'
          ? '#F3E8FF'
          : summary.topCraft.level === 'Rising'
          ? '#E0F2FE'
          : '#F3F4F6';
      const levelFg =
        summary.topCraft.level === 'Expert'
          ? '#B45309'
          : summary.topCraft.level === 'Trusted'
          ? '#7E22CE'
          : summary.topCraft.level === 'Rising'
          ? '#0369A1'
          : '#4B5563';

      ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
      const levelTextWidth = ctx.measureText(cardCopy.tierTitle).width;
      ctx.fillStyle = levelBg;
      drawRoundedRect(ctx, 96, 168, levelTextWidth + 40, 40, 20);
      ctx.fill();
      ctx.fillStyle = levelFg;
      ctx.fillText(cardCopy.tierTitle, 116, 194);

      // Hero Impact Headline
      ctx.fillStyle = '#111827';
      ctx.font = '700 40px "Plus Jakarta Sans", system-ui, sans-serif';
      const nextY = wrapCanvasText(
        ctx,
        cardCopy.headline,
        96,
        266,
        1008,
        52
      );

      // Subline
      ctx.fillStyle = '#6B7280';
      ctx.font = '500 21px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(cardCopy.subline, 96, Math.max(nextY + 12, 370));

      // Divider
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(96, 446);
      ctx.lineTo(1104, 446);
      ctx.stroke();

      // Reviewer Identity Bottom Left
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

      // Metrics Bottom Right
      ctx.textAlign = 'right';
      ctx.fillStyle = '#10B981';
      ctx.font = '700 32px "JetBrains Mono", monospace';
      ctx.fillText(`${summary.totalPoints} pts`, 1104, 504);
      ctx.fillStyle = '#6B7280';
      ctx.font = '500 16px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(
        `${summary.uniqueCreatorsHelped} creators helped`,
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
      link.download = `show-your-work-${slug || 'reviewer'}-recognition.png`;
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
              {isOwnProfile
                ? 'Share Your Reviewer Recognition'
                : `Share ${user.name}’s Impact`}
            </h2>
            <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
              Verified critique reputation you can download or link on LinkedIn, X, or your portfolio.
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
                Verified Critique Reputation
              </span>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full font-semibold px-3 py-1 text-xs ${levelTheme.bg} ${levelTheme.text}`}
                >
                  <Award className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{cardCopy.tierTitle}</span>
                </span>
                {summary.isFoundingReviewer && (
                  <span className="inline-flex items-center gap-1 rounded-full font-semibold px-2.5 py-1 text-xs bg-[#FEF3C7] text-[#B45309]">
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    <span>Founding Reviewer</span>
                  </span>
                )}
              </div>

              <p className="text-xl sm:text-2xl font-bold text-[#111827] tracking-tight leading-snug [text-wrap:balance]">
                {cardCopy.headline}
              </p>

              <p className="text-xs sm:text-sm text-[#6B7280]">
                {cardCopy.subline}
              </p>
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
                  {summary.uniqueCreatorsHelped === 1 ? 'creator' : 'creators'}{' '}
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
