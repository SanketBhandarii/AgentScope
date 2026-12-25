'use client';

import { InteractionTrace, TraceStep } from '@/types/agentScope';
import {
  AlertTriangle,
  ArrowDown,
  CheckCircle2,
  Database,
  FileText,
  GitBranch,
  HelpCircle,
  MessageSquare,
  Wrench,
  X,
} from 'lucide-react';

interface ClayTraceCanvasProps {
  trace: InteractionTrace;
  selectedStepId?: string;
  onSelectStep: (stepId: string) => void;
  showInlineDetail?: boolean;
}

function FlowConnectorHorizontal({ error }: { error?: boolean }) {
  const color = error ? '#B91C1C' : '#2F54EB';
  return (
    <div className="hidden lg:flex items-center justify-center self-center pt-6">
      <svg width="44" height="24" viewBox="0 0 44 24" fill="none" aria-hidden="true">
        <line
          x1="2"
          y1="12"
          x2="35"
          y2="12"
          stroke={color}
          strokeWidth="2"
          className="animate-flow-dash"
        />
        <path
          d="M32 7L39 12L32 17"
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
  const color = error ? '#B91C1C' : '#2F54EB';
  return (
    <div className="flex justify-center py-0.5">
      <svg width="20" height="22" viewBox="0 0 20 22" fill="none" aria-hidden="true">
        <line
          x1="10"
          y1="1"
          x2="10"
          y2="16"
          stroke={color}
          strokeWidth="2"
          className="animate-flow-dash"
        />
        <path
          d="M5 13L10 19L15 13"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function ClayTraceCanvas({
  trace,
  selectedStepId,
  onSelectStep,
  showInlineDetail = true,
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

  const activeStep = trace.steps.find((s) => s.id === selectedStepId) || null;

  const isSolved = trace.evaluation.verdict === 'solved';
  const isUncertain = trace.evaluation.verdict === 'uncertain';
  const hasMismatch = trace.evaluation.verdict === 'fake_success' || trace.evaluation.verdict === 'failed';

  function stepCardClass(step: TraceStep) {
    const active = selectedStepId === step.id;
    const isErr = step.status === 'error';
    return `w-full text-left bg-white rounded-xl p-3.5 transition-all border ${
      active
        ? 'border-2 border-[#0A0A0A] ring-2 ring-[#2F54EB]/20 shadow-sm'
        : isErr
          ? 'border-[#FF6B78] hover:border-[#B91C1C]'
          : 'border-[#E5E3DC] hover:border-[#0A0A0A]/50 shadow-xs'
    }`;
  }

  return (
    <div className="p-5 lg:p-7 space-y-5">
      {/* 3-Column Connected Flow */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-start gap-3">
        {/* Column 1: Trigger */}
        <div className="flex-1 flex flex-col gap-2.5 min-w-0">
          <span className="text-xs font-medium text-[#5C5A55] text-center">
            1. Trigger
          </span>
          {triggerStep && (
            <button
              type="button"
              onClick={() => onSelectStep(triggerStep.id)}
              className={stepCardClass(triggerStep)}
            >
              <div className="flex items-start gap-3 mb-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[#111111]">
                    {triggerStep.title}
                  </h3>
                  <p className="text-xs text-[#5C5A55] line-clamp-2 mt-0.5">
                    {triggerStep.content}
                  </p>
                </div>
              </div>
              <div className="pt-2 border-t border-[#E5E3DC] flex items-center justify-between text-xs">
                <span className="text-[#5C5A55]">{trace.customer_name}</span>
                <span className="bg-[#F2F7D6] text-[#3F520A] px-2 py-0.5 rounded-full font-medium">
                  {trace.agent_version}
                </span>
              </div>
            </button>
          )}
        </div>

        <FlowConnectorHorizontal error={false} />

        {/* Column 2: Run & Tools */}
        <div className="flex-[1.15] flex flex-col min-w-0">
          <span className="text-xs font-medium text-[#5C5A55] text-center mb-2.5">
            2. Policy & Tool Execution
          </span>
          {runSteps.length === 0 ? (
            <div className="bg-white border border-[#E5E3DC] rounded-xl p-4 text-xs text-[#5C5A55]">
              No tool calls recorded.
            </div>
          ) : (
            runSteps.map((step, idx) => {
              const isDoc = step.type === 'doc_lookup';
              const isErr = step.status === 'error';
              const isMissing = step.status === 'missing';
              return (
                <div key={step.id}>
                  <button
                    type="button"
                    onClick={() => onSelectStep(step.id)}
                    className={stepCardClass(step)}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isErr
                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                            : isMissing
                              ? 'bg-[#FEF3C7] text-[#B45309]'
                              : isDoc
                                ? 'bg-[#F3F1EC] text-[#111111]'
                                : 'bg-[#E0F2FE] text-[#0369A1]'
                        }`}
                      >
                        {isDoc ? (
                          <FileText className="w-4 h-4" />
                        ) : (
                          <Wrench className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-xs font-semibold text-[#111111] truncate">
                            {step.title}
                          </h3>
                          <span className="font-code text-[11px] text-[#5C5A55] shrink-0">
                            {step.duration_ms}ms
                          </span>
                        </div>
                        <p className="text-[11px] text-[#5C5A55] line-clamp-2 mt-0.5 font-code">
                          {step.content}
                        </p>
                      </div>
                    </div>
                  </button>
                  {idx < runSteps.length - 1 && (
                    <FlowConnectorVertical
                      error={isErr || runSteps[idx + 1].status === 'error'}
                    />
                  )}
                </div>
              );
            })
          )}
        </div>

        <FlowConnectorHorizontal error={hasMismatch} />

        {/* Column 3: Verify */}
        <div className="flex-1 flex flex-col min-w-0">
          <span className="text-xs font-medium text-[#5C5A55] text-center mb-2.5">
            3. Reply & Verification
          </span>

          {replyStep && (
            <button
              type="button"
              onClick={() => onSelectStep(replyStep.id)}
              className={stepCardClass(replyStep)}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    hasMismatch
                      ? 'bg-[#FEE2E2] text-[#B91C1C]'
                      : 'bg-[#F3F1EC] text-[#111111]'
                  }`}
                >
                  <GitBranch className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-semibold text-[#111111]">
                    {replyStep.title}
                  </h3>
                  <p className="text-xs text-[#5C5A55] line-clamp-2 mt-0.5">
                    {replyStep.content}
                  </p>
                </div>
              </div>
            </button>
          )}

          <FlowConnectorVertical error={hasMismatch} />

          <div className="grid grid-cols-2 gap-2.5">
            <div
              className={`bg-white border rounded-xl p-3 ${
                trace.outcome_record && !trace.outcome_record.verified
                  ? 'border-[#FF6B78] bg-[#FEE2E2]/20'
                  : 'border-[#E5E3DC]'
              }`}
            >
              <span className="inline-flex items-center gap-1 bg-[#F3F1EC] text-[#5C5A55] px-2 py-0.5 rounded-full text-[10px] font-medium mb-1">
                <Database className="w-3 h-3" />
                Outcome DB
              </span>
              <h4 className="text-xs font-semibold text-[#111111] truncate">
                {trace.outcome_record
                  ? trace.outcome_record.resource
                  : 'No DB log'}
              </h4>
              <p className="text-[11px] text-[#5C5A55] truncate mt-0.5">
                {trace.outcome_record
                  ? trace.outcome_record.actual_state
                  : 'Telemetry only'}
              </p>
            </div>

            <div className="bg-white border border-[#E5E3DC] rounded-xl p-3">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium mb-1 ${
                  isSolved
                    ? 'bg-[#F2F7D6] text-[#3F520A]'
                    : isUncertain
                      ? 'bg-[#FEF3C7] text-[#B45309]'
                      : 'bg-[#FEE2E2] text-[#B91C1C]'
                }`}
              >
                {isSolved ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : isUncertain ? (
                  <HelpCircle className="w-3 h-3" />
                ) : (
                  <AlertTriangle className="w-3 h-3" />
                )}
                Verdict
              </span>
              <h4 className="text-xs font-semibold text-[#111111]">
                {isSolved
                  ? 'Verified'
                  : isUncertain
                    ? 'Abstained'
                    : trace.evaluation.verdict === 'fake_success'
                      ? 'Fake success'
                      : 'Failed'}
              </h4>
              <p className="text-[11px] text-[#5C5A55] truncate mt-0.5">
                {(trace.evaluation.metrics.latency_ms / 1000).toFixed(2)}s ·{' '}
                {trace.evaluation.metrics.tokens_used} tok
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Step Detail Panel — opens RIGHT HERE when user clicks any node! */}
      {showInlineDetail && activeStep && (
        <div className="bg-white border-2 border-[#0A0A0A] rounded-xl p-4 shadow-sm space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ArrowDown className="w-3.5 h-3.5 text-[#2F54EB]" />
              <span className="text-xs font-semibold text-[#111111]">
                Selected Step: {activeStep.title}
              </span>
              <span className="font-code text-[11px] text-[#5C5A55] bg-[#FAF9F6] px-2 py-0.5 rounded-sm border border-[#E5E3DC]">
                {activeStep.timestamp} · {activeStep.duration_ms}ms
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectStep('')}
              className="rounded-md p-1 text-[#5C5A55] hover:bg-[#F3F1EC]"
              aria-label="Close step inspector"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <pre className="whitespace-pre-wrap break-words rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] p-3 font-code text-xs text-[#111111]">
            {activeStep.content}
          </pre>
        </div>
      )}
    </div>
  );
}
