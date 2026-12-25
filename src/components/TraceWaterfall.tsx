'use client';

import { useMemo } from 'react';
import { TraceStep } from '@/types/agentScope';

interface TraceWaterfallProps {
  steps: TraceStep[];
}

export function TraceWaterfall({ steps }: TraceWaterfallProps) {
  const bars = useMemo(() => {
    const totalMs = Math.max(
      steps.reduce((acc, s) => acc + (s.duration_ms || 100), 0),
      1
    );

    let offset = 0;
    return steps.map((step) => {
      const dur = step.duration_ms || 100;
      const leftPct = Math.min((offset / totalMs) * 100, 94);
      const widthPct = Math.min(Math.max((dur / totalMs) * 100, 4), 100 - leftPct);
      offset += dur;
      return { step, dur, leftPct, widthPct };
    });
  }, [steps]);

  return (
    <div className="bg-[#FAF9F6] p-5 space-y-2.5">
      {bars.map(({ step, dur, leftPct, widthPct }) => {
        const barColor =
          step.status === 'error'
            ? 'bg-[#B91C1C]'
            : step.status === 'missing' || step.status === 'warning'
              ? 'bg-[#B45309]'
              : 'bg-[#2F54EB]';

        return (
          <div
            key={step.id}
            className="grid grid-cols-12 items-center gap-3 text-xs py-1"
          >
            <div className="col-span-5 truncate font-medium text-[#111111]">
              {step.title}
            </div>

            <div className="col-span-5 relative h-2.5 rounded-full bg-[#E5E3DC] overflow-hidden">
              <div
                className={`absolute top-0 bottom-0 rounded-full ${barColor}`}
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
              />
            </div>

            <div className="col-span-2 text-right font-code text-[11px] text-[#5C5A55]">
              {dur}ms
            </div>
          </div>
        );
      })}
    </div>
  );
}
