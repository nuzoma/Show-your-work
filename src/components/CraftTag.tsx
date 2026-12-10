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
      ? 'px-3 py-1 text-[13px] gap-1.5'
      : 'px-2.5 py-0.5 text-xs gap-1.5';

  return (
    <span
      className={`inline-flex items-center rounded-full border font-semibold tracking-tight whitespace-nowrap shrink-0 ${theme.bg} ${theme.border} ${theme.text} ${pad}`}
    >
      <CraftIcon craft={craft} className={size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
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
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap shrink-0 ${theme.bg} ${theme.border} ${theme.text} ${
        large ? 'px-4 py-1.5 text-sm' : 'px-2.5 py-0.5 text-xs'
      }`}
    >
      <Award className={large ? 'w-4 h-4' : 'w-3 h-3'} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function FoundingTag() {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#784708] bg-[#F4DFB0] border border-[#E5C98B] rounded-full px-2.5 py-0.5 whitespace-nowrap shrink-0">
      <Sparkles className="w-3 h-3" aria-hidden="true" />
      <span>Founding Reviewer</span>
    </span>
  );
}
