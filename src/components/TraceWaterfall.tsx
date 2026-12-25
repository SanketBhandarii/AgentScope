'use client';

import { TraceStep } from '@/types/agentScope';

interface TraceWaterfallProps {
  steps: TraceStep[];
}

export function TraceWaterfall({ steps }: TraceWaterfallProps) {
  const totalMs = Math.max(
    steps.reduce((acc, s) => acc + (s.duration_ms || 100), 0),
    1
  );

  let runningOffset = 0;

  return (
    <div className="rounded-xl border border-[#E4E4D0] bg-white p-4 space-y-2.5">
      {steps.map((step) => {
        const dur = step.duration_ms || 100;
        const leftPct = (runningOffset / totalMs) * 100;
        const widthPct = Math.max((dur / totalMs) * 100, 4);
        runningOffset += dur;

        const barColor =
          step.status === 'error'
            ? 'bg-[#FF6C4C]'
            : step.status === 'missing' || step.status === 'warning'
              ? 'bg-[#FFA946]'
              : 'bg-[#034F46]';

        return (
          <div
            key={step.id}
            className="grid grid-cols-12 items-center gap-3 text-xs py-1"
          >
            <div className="col-span-5 truncate font-medium text-[#1A1A1A]">
              {step.title}
            </div>

            <div className="col-span-5 relative h-3 rounded-full bg-[#F6F6E0] overflow-hidden">
              <div
                className={`absolute top-0 bottom-0 rounded-full ${barColor}`}
                style={{
                  left: `${Math.min(leftPct, 94)}%`,
                  width: `${Math.min(widthPct, 100 - Math.min(leftPct, 94))}%`,
                }}
              />
            </div>

            <div className="col-span-2 text-right font-mono text-[11px] text-[#4A4A43]">
              {dur}ms
            </div>
          </div>
        );
      })}
    </div>
  );
}
