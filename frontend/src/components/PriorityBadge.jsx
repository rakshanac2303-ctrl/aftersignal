import React from 'react';
import { getPriorityColors } from '../constants/categories';

export default function PriorityBadge({ score, size = 'md' }) {
  const { tier, bg, text, border } = getPriorityColors(score);
  const padding = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${bg} ${text} ${border} ${padding}`}
    >
      <span className="font-mono">{Math.round(score)}</span>
      <span className="opacity-75">•</span>
      <span>{tier}</span>
    </span>
  );
}
