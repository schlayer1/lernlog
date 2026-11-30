import React from 'react';
import { ModuleLevelTag } from '../../types/lernlog';

const LEVEL_MAP: Record<
  ModuleLevelTag,
  { label: string; className: string }
> = {
  basis: {
    label: 'Niveau: Basis',
    className: 'bg-hbs-amber-light text-hbs-amber-dark border-hbs-amber/30',
  },
  standard: {
    label: 'Niveau: Standard',
    className: 'bg-hbs-blue-light text-hbs-blue-deep border-hbs-blue/25',
  },
  vertiefung: {
    label: 'Niveau: Vertiefung',
    className: 'bg-hbs-teal-light text-hbs-teal-deep border-hbs-teal/30',
  },
};

export const LevelBadge: React.FC<{ level?: ModuleLevelTag; compact?: boolean }> = ({
  level,
  compact = false,
}) => {
  if (!level) return null;
  const cfg = LEVEL_MAP[level];
  const shortLabel =
    level === 'basis'
      ? 'Basis'
      : level === 'standard'
      ? 'Standard'
      : 'Vertiefung';

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border tracking-tight ${cfg.className}`}
    >
      {compact ? shortLabel : cfg.label}
    </span>
  );
};
