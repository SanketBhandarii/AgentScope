'use client';

import { VerdictStatus } from '@/types/agentScope';

interface VerdictBadgeProps {
  verdict: VerdictStatus;
  size?: 'sm' | 'md';
}

const VERDICT_CONFIG: Record<
  VerdictStatus,
  { label: string; bg: string; text: string }
> = {
  solved: {
    label: 'Solved',
    bg: 'bg-[#34D399]/20',
    text: 'text-[#034F46]',
  },
  fake_success: {
    label: 'Fake success',
    bg: 'bg-[#FF6C4C]/15',
    text: 'text-[#9A240C]',
  },
  failed: {
    label: 'Failed',
    bg: 'bg-[#FF6C4C]/15',
    text: 'text-[#9A240C]',
  },
  uncertain: {
    label: 'Uncertain',
    bg: 'bg-[#FFA946]/20',
    text: 'text-[#7C4200]',
  },
};

export function VerdictBadge({ verdict, size = 'sm' }: VerdictBadgeProps) {
  const cfg = VERDICT_CONFIG[verdict];

  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold ${cfg.bg} ${cfg.text} ${
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs'
      }`}
    >
      {cfg.label}
    </span>
  );
}
