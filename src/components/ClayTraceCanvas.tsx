'use client';

import { useEffect, useState } from 'react';
import { InteractionTrace, TraceStep } from '@/types/agentScope';
import { RotateCcw, X } from 'lucide-react';

interface ClayTraceCanvasProps {
  trace: InteractionTrace;
  selectedStepId?: string;
  onSelectStep: (stepId: string) => void;
  showInlineDetail?: boolean;
  autoPlay?: boolean;
}

function FlowConnectorHorizontal({ error }: { error?: boolean }) {
  const color = error ? '#DC2626' : '#5C5A55';
  return (
    <div className="hidden lg:flex items-center justify-center shrink-0 mt-[46px] animate-fade-up">
      <svg width="52" height="24" viewBox="0 0 52 24" fill="none" aria-hidden="true">
        <line
          x1="2"
          y1="12"
          x2="44"
          y2="12"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          className="animate-draw-x"
        />
        <path
          d="M38 7L45 12L38 17"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function FlowConnectorVertical({ error }: { error?: boolean }) {
  const color = error ? '#DC2626' : '#5C5A55';
  return (
    <div className="flex justify-center py-1 animate-fade-up">
      <svg width="24" height="28" viewBox="0 0 24 28" fill="none" aria-hidden="true">
        <line
          x1="12"
          y1="2"
          x2="12"
          y2="22"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          className="animate-draw-y"
        />
        <path
          d="M7 17L12 23L17 17"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function StepStatusTag({ status }: { status: TraceStep['status'] }) {
  if (status === 'error') {
    return (
      <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
        Error
      </span>
    );
  }
  if (status === 'missing' || status === 'warning') {
    return (
      <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
        Missing log
      </span>
    );
  }
  return (
    <span className="rounded-full bg-[#F2F7D6] px-2.5 py-0.5 text-[11px] font-semibold text-[#3F520A]">
      Done
    </span>
  );
}

export function ClayTraceCanvas({
  trace,
  selectedStepId,
  onSelectStep,
  showInlineDetail = true,
  autoPlay = true,
}: ClayTraceCanvasProps) {
  const triggerStep =
    trace.steps.find((s) => s.type === 'user_message') || trace.steps[0];
  const runSteps = trace.steps.filter(
    (s) =>
      s.id !== triggerStep?.id &&
      s.type !== 'final_reply' &&
      s.type !== 'agent_claim'
  );
  const replyStep =
    trace.steps.find((s) => s.type === 'final_reply') ||
    trace.steps[trace.steps.length - 1];

  const totalStages = trace.steps.length + 1;
  const [revealedCount, setRevealedCount] = useState<number>(
    autoPlay ? 1 : totalStages
  );
  const [playNonce, setPlayNonce] = useState(0);

  useEffect(() => {
    if (!autoPlay) {
      setRevealedCount(totalStages);
      return;
    }
    setRevealedCount(1);
    let current = 1;
    const interval = setInterval(() => {
      current += 1;
      setRevealedCount(current);
      if (current >= totalStages) {
        clearInterval(interval);
      }
    }, 800);

    return () => clearInterval(interval);
  }, [trace.id, totalStages, autoPlay, playNonce]);

  const activeStep = trace.steps.find((s) => s.id === selectedStepId) || null;
  const hasMismatch =
    trace.evaluation.verdict === 'fake_success' ||
    trace.evaluation.verdict === 'failed';

  const stepIndexMap = new Map<string, number>();
  trace.steps.forEach((s, idx) => stepIndexMap.set(s.id, idx + 1));

  function getCardStyle(step: TraceStep) {
    const isSelected = selectedStepId === step.id;
    const isErr = step.status === 'error';

    return `animate-card-arrive cursor-pointer w-full text-left rounded-xl p-4 transition-all duration-300 ${
      isSelected
        ? 'bg-[#F3F1EC] shadow-md'
        : isErr
          ? 'bg-[#FEF2F2] shadow-xs hover:shadow-sm'
          : 'bg-white shadow-xs hover:shadow-md'
    }`;
  }

  const triggerOrder = triggerStep ? stepIndexMap.get(triggerStep.id) || 1 : 1;
  const firstRunOrder = runSteps.length > 0 ? stepIndexMap.get(runSteps[0].id) || 2 : triggerOrder + 1;
  const replyOrder = replyStep ? stepIndexMap.get(replyStep.id) || trace.steps.length : trace.steps.length;
  const outcomeRevealed = revealedCount >= totalStages;

  return (
    <div className="p-6 lg:p-7 space-y-5">
      {autoPlay && (
        <div className="flex items-center justify-between text-xs text-[#5C5A55]">
          <span>
            {revealedCount < totalStages
              ? `Step ${revealedCount} of ${totalStages} executing...`
              : 'Simulation complete · Click any card to inspect full text'}
          </span>
          <button
            type="button"
            onClick={() => setPlayNonce((n) => n + 1)}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-[#111111] shadow-xs hover:bg-[#F3F1EC]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Replay
          </button>
        </div>
      )}

      {/* 3-Column Connected Flow (Cards arrive one by one!) */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-start gap-1 min-h-[180px]">
        {/* Column 1: Customer Prompt */}
        <div className="flex-1 min-w-0">
          {triggerStep && revealedCount >= triggerOrder && (
            <button
              type="button"
              onClick={() => onSelectStep(triggerStep.id)}
              className={getCardStyle(triggerStep)}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#F3F1EC] font-code text-xs font-bold text-[#111111]">
                  01
                </span>
                <StepStatusTag status={triggerStep.status} />
              </div>
              <h3 className="text-[15px] font-semibold text-[#111111]">
                Customer asked
              </h3>
              <p className="text-[14px] leading-relaxed text-[#5C5A55] mt-1">
                {triggerStep.content}
              </p>
            </button>
          )}
        </div>

        {revealedCount >= firstRunOrder && <FlowConnectorHorizontal error={false} />}

        {/* Column 2: Policy & Tools */}
        <div className="flex-[1.15] flex flex-col min-w-0">
          {runSteps.map((step, idx) => {
            const order = stepIndexMap.get(step.id) || idx + 2;
            if (revealedCount < order) return null;
            const nextStep = runSteps[idx + 1];
            const nextOrder = nextStep ? stepIndexMap.get(nextStep.id) || order + 1 : 999;
            const isErr = step.status === 'error';

            return (
              <div key={step.id}>
                <button
                  type="button"
                  onClick={() => onSelectStep(step.id)}
                  className={getCardStyle(step)}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#F3F1EC] font-code text-xs font-bold text-[#111111]">
                      0{order}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-code text-xs text-[#5C5A55]">
                        {step.duration_ms}ms
                      </span>
                      <StepStatusTag status={step.status} />
                    </div>
                  </div>
                  <h3 className="text-[15px] font-semibold text-[#111111]">
                    {step.title}
                  </h3>
                  <p className="text-[13px] leading-snug text-[#5C5A55] line-clamp-2 mt-1 font-code">
                    {step.content}
                  </p>
                </button>
                {nextStep && revealedCount >= nextOrder && (
                  <FlowConnectorVertical
                    error={isErr || nextStep.status === 'error'}
                  />
                )}
              </div>
            );
          })}
        </div>

        {revealedCount >= replyOrder && <FlowConnectorHorizontal error={hasMismatch} />}

        {/* Column 3: Agent Reply & Real Outcome */}
        <div className="flex-1 flex flex-col min-w-0">
          {replyStep && revealedCount >= replyOrder && (
            <button
              type="button"
              onClick={() => onSelectStep(replyStep.id)}
              className={getCardStyle(replyStep)}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#F3F1EC] font-code text-xs font-bold text-[#111111]">
                  0{replyOrder}
                </span>
                <StepStatusTag status={replyStep.status} />
              </div>
              <h3 className="text-[15px] font-semibold text-[#111111]">
                Agent replied
              </h3>
              <p className="text-[14px] leading-relaxed text-[#5C5A55] line-clamp-3 mt-1">
                {replyStep.content}
              </p>
            </button>
          )}

          {outcomeRevealed && <FlowConnectorVertical error={hasMismatch} />}

          {outcomeRevealed && (
            <div
              className={`animate-card-arrive rounded-xl p-4 shadow-xs ${
                trace.outcome_record && !trace.outcome_record.verified
                  ? 'bg-[#FEF2F2]'
                  : trace.evaluation.verdict === 'uncertain'
                    ? 'bg-[#FFFBEB]'
                    : 'bg-[#F2F7D6]/75'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex h-6 px-2 items-center justify-center rounded-md bg-white font-code text-[11px] font-bold text-[#111111]">
                  PROOF
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    hasMismatch
                      ? 'bg-[#FEE2E2] text-[#B91C1C]'
                      : trace.evaluation.verdict === 'uncertain'
                        ? 'bg-[#FEF3C7] text-[#B45309]'
                        : 'bg-white text-[#15803D]'
                  }`}
                >
                  {trace.evaluation.verdict === 'fake_success'
                    ? 'Mismatch'
                    : trace.evaluation.verdict === 'uncertain'
                      ? 'No log'
                      : trace.evaluation.verdict === 'failed'
                        ? 'Failed'
                        : 'Verified'}
                </span>
              </div>
              <h3 className="text-[15px] font-semibold text-[#111111]">
                {trace.outcome_record
                  ? `Database: ${trace.outcome_record.resource}`
                  : 'Verification check'}
              </h3>
              <p className="text-[14px] leading-relaxed text-[#2E2C29] mt-1">
                {trace.outcome_record
                  ? trace.outcome_record.actual_state
                  : trace.evaluation.verdict_reason}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Inline Step Detail Panel */}
      {showInlineDetail && activeStep && (
        <div className="animate-fade-up bg-white rounded-xl p-5 shadow-md space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-[15px] font-semibold text-[#111111]">
                {activeStep.title}
              </span>
              <span className="font-code text-xs text-[#5C5A55] bg-[#FAF9F6] px-2.5 py-1 rounded-md">
                {activeStep.timestamp} · {activeStep.duration_ms}ms
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectStep('')}
              className="cursor-pointer rounded-lg p-1.5 text-[#5C5A55] hover:bg-[#F3F1EC]"
              aria-label="Close step detail"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <pre className="whitespace-pre-wrap break-words rounded-lg bg-[#FAF9F6] p-4 font-code text-[13px] leading-relaxed text-[#111111]">
            {activeStep.content}
          </pre>
        </div>
      )}
    </div>
  );
}
