'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { InteractionTrace, TraceStep } from '@/types/agentScope';
import { RotateCcw, X } from 'lucide-react';

interface ClayTraceCanvasProps {
  trace: InteractionTrace;
  selectedStepId?: string;
  onSelectStep: (stepId: string) => void;
  showInlineDetail?: boolean;
  autoPlay?: boolean;
}

function FlowConnectorHorizontal({
  visible,
  error,
  uncertain,
}: {
  visible: boolean;
  error?: boolean;
  uncertain?: boolean;
}) {
  const color = error ? '#DC2626' : uncertain ? '#B45309' : '#15803D';
  return (
    <motion.div
      initial={false}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: 0.3 }}
      className="hidden lg:flex items-center justify-center mt-[46px]"
    >
      <svg
        width="44"
        height="24"
        viewBox="0 0 44 24"
        fill="none"
        aria-hidden="true"
        style={{ filter: `drop-shadow(0 0 5px ${color}55)` }}
      >
        <line
          x1="2"
          y1="12"
          x2="35"
          y2="12"
          stroke={color}
          strokeWidth="2.4"
          className="animate-flow-dash"
        />
        <path
          d="M31 7L38 12L31 17"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </motion.div>
  );
}

function FlowConnectorVertical({
  visible,
  error,
  uncertain,
}: {
  visible: boolean;
  error?: boolean;
  uncertain?: boolean;
}) {
  const color = error ? '#DC2626' : uncertain ? '#B45309' : '#15803D';
  return (
    <motion.div
      initial={false}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: 0.3 }}
      className="flex justify-center py-1"
    >
      <svg
        width="24"
        height="26"
        viewBox="0 0 24 26"
        fill="none"
        aria-hidden="true"
        style={{ filter: `drop-shadow(0 0 5px ${color}55)` }}
      >
        <line
          x1="12"
          y1="2"
          x2="12"
          y2="19"
          stroke={color}
          strokeWidth="2.4"
          className="animate-flow-dash"
        />
        <path
          d="M7 15L12 21L17 15"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </motion.div>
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
    <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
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
  const replyStep =
    [...trace.steps].reverse().find((s) => s.type === 'final_reply') ||
    trace.steps[trace.steps.length - 1];
  const runSteps = trace.steps.filter(s=>s!==triggerStep && s!==replyStep);

  const totalStages = trace.steps.length + 1;
  const [playNonce, setPlayNonce] = useState(0);
  const animKey = `${trace.id}:${playNonce}`;
  const [animState, setAnimState] = useState({ key: animKey, count: 1 });

  const revealedCount = !autoPlay
    ? totalStages
    : animState.key === animKey
      ? animState.count
      : 1;

  useEffect(() => {
    if (!autoPlay) return;
    let current = 1;
    const interval = setInterval(() => {
      current += 1;
      setAnimState({ key: animKey, count: current });
      if (current >= totalStages) {
        clearInterval(interval);
      }
    }, 650);

    return () => clearInterval(interval);
  }, [animKey, totalStages, autoPlay]);

  const activeStep = trace.steps.find((s) => s.id === selectedStepId) || null;
  const hasMismatch =
    trace.evaluation.verdict === 'fake_success' ||
    trace.evaluation.verdict === 'failed';
  const isUncertain = trace.evaluation.verdict === 'uncertain';

  const stepIndexMap = new Map<string, number>();
  trace.steps.forEach((s, idx) => stepIndexMap.set(s.id, idx + 1));

  function getCardStyle(step: TraceStep) {
    const isSelected = selectedStepId === step.id;
    const isErr = step.status === 'error';

    return `cursor-pointer w-full text-left rounded-xl p-4 border transition-colors ${
      isSelected
        ? 'bg-[#F0F7FF]/70 border-[#93C5FD]'
        : isErr
          ? 'bg-[#FEF2F2] border-[#FCA5A5] hover:border-[#F87171]'
          : 'bg-white border-[#E5E3DC] hover:border-[#D1CEC5]'
    }`;
  }

  const firstRunOrder =
    runSteps.length > 0 ? stepIndexMap.get(runSteps[0].id) || 2 : 2;
  const replyOrder = replyStep
    ? stepIndexMap.get(replyStep.id) || trace.steps.length
    : trace.steps.length;
  const outcomeRevealed = revealedCount >= totalStages;

  return (
    <div className="p-6 lg:p-7 space-y-5">
      {autoPlay && (
        <div className="flex items-center justify-between text-xs text-[#5C5A55]">
          <span>
            {revealedCount < totalStages
              ? `Showing saved step ${revealedCount} of ${totalStages}`
              : ''}
          </span>
          <button
            type="button"
            onClick={() => setPlayNonce((n) => n + 1)}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#FAF9F6]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Replay timeline
          </button>
        </div>
      )}

      {/* Fixed 5-track grid prevents layout jump while Framer Motion fades cards in one-by-one */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_44px_1.15fr_44px_1fr] items-start gap-y-2">
        {/* Column 1: Customer Prompt */}
        <div className="min-w-0">
          {triggerStep && (
            <motion.button
              type="button"
              initial={false}
              animate={{
                opacity: revealedCount >= 1 ? 1 : 0,
                y: revealedCount >= 1 ? 0 : 8,
              }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              style={{ pointerEvents: revealedCount >= 1 ? 'auto' : 'none' }}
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
            </motion.button>
          )}
        </div>

        <FlowConnectorHorizontal visible={revealedCount >= firstRunOrder} />

        {/* Column 2: Policy & Tools */}
        <div className="flex flex-col min-w-0">
          {runSteps.length === 0 ? (
            <motion.div
              initial={false}
              animate={{ opacity: revealedCount >= 2 ? 1 : 0 }}
              className="bg-white rounded-xl p-4 text-[14px] text-[#5C5A55]"
            >
              Direct reply without tool calls.
            </motion.div>
          ) : (
            runSteps.map((step, idx) => {
              const order = stepIndexMap.get(step.id) || idx + 2;
              const nextStep = runSteps[idx + 1];
              const nextOrder = nextStep
                ? stepIndexMap.get(nextStep.id) || order + 1
                : 999;
              const isErr = step.status === 'error';
              const visible = revealedCount >= order;

              return (
                <div key={step.id}>
                  <motion.button
                    type="button"
                    initial={false}
                    animate={{
                      opacity: visible ? 1 : 0,
                      y: visible ? 0 : 8,
                    }}
                    transition={{ duration: 0.35, ease: 'easeOut' }}
                    style={{ pointerEvents: visible ? 'auto' : 'none' }}
                    onClick={() => onSelectStep(step.id)}
                    className={getCardStyle(step)}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#F3F1EC] font-code text-xs font-bold text-[#111111]">
                        0{order}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-code text-xs text-[#5C5A55]">
                          {step.duration_ms == null ? "Unknown" : step.duration_ms+" ms"}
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
                  </motion.button>
                  {nextStep && (
                    <FlowConnectorVertical
                      visible={revealedCount >= nextOrder}
                      error={isErr || nextStep.status === 'error'}
                      uncertain={nextStep.status === 'missing'}
                    />
                  )}
                </div>
              );
            })
          )}
        </div>

        <FlowConnectorHorizontal
          visible={revealedCount >= replyOrder}
          error={hasMismatch}
          uncertain={isUncertain}
        />

        {/* Column 3: Agent Reply & Real Outcome */}
        <div className="flex flex-col min-w-0">
          {replyStep && (
            <motion.button
              type="button"
              initial={false}
              animate={{
                opacity: revealedCount >= replyOrder ? 1 : 0,
                y: revealedCount >= replyOrder ? 0 : 8,
              }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              style={{ pointerEvents: revealedCount >= replyOrder ? 'auto' : 'none' }}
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
            </motion.button>
          )}

          <FlowConnectorVertical
            visible={outcomeRevealed}
            error={hasMismatch}
            uncertain={isUncertain}
          />

          <motion.div
            initial={false}
            animate={{
              opacity: outcomeRevealed ? 1 : 0,
              y: outcomeRevealed ? 0 : 8,
            }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className={`rounded-xl border p-4 ${
              trace.outcome_record && !trace.outcome_record.verified
                ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                : isUncertain
                  ? 'border-[#FCD34D] bg-[#FFFBEB]'
                  : 'border-[#86EFAC] bg-[#ECFDF5]'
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
                    : isUncertain
                      ? 'bg-[#FEF3C7] text-[#B45309]'
                      : 'bg-white text-[#15803D]'
                }`}
              >
                {trace.evaluation.verdict === 'fake_success'
                  ? 'Mismatch'
                  : isUncertain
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
          </motion.div>
        </div>
      </div>

      {/* Inline Step Detail Panel */}
      {showInlineDetail && activeStep && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-[#E5E3DC] rounded-xl p-5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-[15px] font-semibold text-[#111111]">
                {activeStep.title}
              </span>
              <span className="font-code text-xs text-[#5C5A55] bg-[#FAF9F6] px-2.5 py-1 rounded-md">
                {activeStep.timestamp} · {activeStep.duration_ms == null ? "Unknown" : activeStep.duration_ms+" ms"}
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
        </motion.div>
      )}
    </div>
  );
}
