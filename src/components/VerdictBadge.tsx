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
    bg: 'bg-[#DCFCE7]',
    text: 'text-[#15803D]',
  },
  fake_success: {
    label: 'Fake success',
    bg: 'bg-[#FEE2E2]',
    text: 'text-[#B91C1C]',
  },
  failed: {
    label: 'Failed',
    bg: 'bg-[#FEE2E2]',
    text: 'text-[#B91C1C]',
  },
  uncertain: {
    label: 'Uncertain',
    bg: 'bg-[#FEF3C7]',
    text: 'text-[#B45309]',
  },
};

export function VerdictBadge({ verdict, size = 'sm' }: VerdictBadgeProps) {
  const cfg = VERDICT_CONFIG[verdict];

  return (
    <span
      className={`inline-flex shrink-0 whitespace-nowrap items-center rounded-full font-medium ${cfg.bg} ${cfg.text} ${
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs'
      }`}
    >
      {cfg.label}
    </span>
  );
}
