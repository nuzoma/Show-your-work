import React from 'react';
import {
  Award,
  Code2,
  FileText,
  Layers,
  Palette,
  PenTool,
  Sparkles,
} from 'lucide-react';
import {
  CRAFT_THEME,
  Craft,
  LEVEL_THEME,
  ReputationLevel,
} from '../types';

export function CraftIcon({
  craft,
  className = 'w-3.5 h-3.5',
}: {
  craft: Craft;
  className?: string;
}) {
  switch (craft) {
    case 'UI/UX':
      return <Layers className={className} />;
    case 'Product Writing':
      return <FileText className={className} />;
    case 'Frontend Dev':
      return <Code2 className={className} />;
    case 'Brand Design':
      return <Palette className={className} />;
    case 'Illustration':
      return <PenTool className={className} />;
  }
}

export function CraftTag({
  craft,
  size = 'sm',
}: {
  craft: Craft;
  size?: 'sm' | 'md';
}) {
  const theme = CRAFT_THEME[craft];
  const pad =
    size === 'md'
      ? 'pl-1.5 pr-3 py-1 text-[13px] gap-2'
      : 'pl-1 pr-2.5 py-0.5 text-xs gap-1.5';
  const iconWrap = size === 'md' ? 'w-6 h-6' : 'w-5 h-5';

  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold whitespace-nowrap shrink-0 ${theme.bg} ${theme.text} ${pad}`}
    >
      <span
        className={`inline-flex items-center justify-center rounded-full ${theme.iconBg} ${iconWrap}`}
        aria-hidden="true"
      >
        <CraftIcon craft={craft} className="w-3 h-3" />
      </span>
      <span>{craft}</span>
    </span>
  );
}

export function LevelBadge({
  level,
  craft,
  large = false,
}: {
  level: ReputationLevel;
  craft?: Craft;
  large?: boolean;
}) {
  const theme = LEVEL_THEME[level];
  const label = craft ? `${level} Reviewer: ${craft}` : `${level} Reviewer`;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap shrink-0 ${theme.bg} ${theme.text} ${
        large ? 'px-3.5 py-1.5 text-sm' : 'px-2.5 py-0.5 text-xs'
      }`}
    >
      <Award className={large ? 'w-4 h-4' : 'w-3 h-3'} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function FoundingTag() {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309] bg-[#FEF3C7] rounded-full px-2.5 py-0.5 whitespace-nowrap shrink-0">
      <Sparkles className="w-3 h-3" aria-hidden="true" />
      <span>Founding Reviewer</span>
    </span>
  );
}
