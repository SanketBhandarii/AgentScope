'use client';

import { InteractionTrace, TraceStep } from '@/types/agentScope';
import {
  CheckCircle2,
  Database,
  FileText,
  MessageSquare,
  Sparkles,
  Wrench,
  X,
  AlertTriangle,
} from 'lucide-react';

interface ClayTraceCanvasProps {
  trace: InteractionTrace;
  selectedStepId?: string;
  onSelectStep: (stepId: string) => void;
  showInlineDetail?: boolean;
}

function FlowConnectorHorizontal({ error }: { error?: boolean }) {
  const color = error ? '#DC2626' : '#2F54EB';
  return (
    <div className="hidden lg:flex items-center justify-center shrink-0 mt-[46px]">
      <svg width="48" height="24" viewBox="0 0 48 24" fill="none" aria-hidden="true">
        <line
          x1="2"
          y1="12"
          x2="38"
          y2="12"
          stroke={color}
          strokeWidth="2.5"
          className="animate-flow-dash"
        />
        <path
          d="M34 6L42 12L34 18"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function FlowConnectorVertical({ error }: { error?: boolean }) {
  const color = error ? '#DC2626' : '#2F54EB';
  return (
    <div className="flex justify-center py-1">
      <svg width="24" height="26" viewBox="0 0 24 26" fill="none" aria-hidden="true">
        <line
          x1="12"
          y1="2"
          x2="12"
          y2="19"
          stroke={color}
          strokeWidth="2.5"
          className="animate-flow-dash"
        />
        <path
          d="M6 15L12 22L18 15"
          stroke={color}
          strokeWidth="2.5"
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
  const hasMismatch =
    trace.evaluation.verdict === 'fake_success' ||
    trace.evaluation.verdict === 'failed';

  function stepCardClass(step: TraceStep) {
    const active = selectedStepId === step.id;
    const isErr = step.status === 'error';
    return `cursor-pointer w-full text-left bg-white rounded-xl p-4 transition-all duration-200 ${
      active
        ? 'ring-2 ring-[#2F54EB] shadow-md'
        : isErr
          ? 'border border-[#FCA5A5] bg-[#FEF2F2]/60 hover:shadow-md'
          : 'border border-[#E5E3DC] hover:border-[#D1CEC5] hover:shadow-sm'
    }`;
  }

  return (
    <div key={trace.id} className="animate-fade-up p-6 lg:p-8 space-y-6">
      {/* 3-Column Connected Flow */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-start gap-2">
        {/* Column 1: Customer Prompt */}
        <div className="flex-1 min-w-0">
          {triggerStep && (
            <button
              type="button"
              onClick={() => onSelectStep(triggerStep.id)}
              className={stepCardClass(triggerStep)}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center shrink-0">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[15px] font-semibold text-[#111111]">
                    Customer asked
                  </h3>
                  <p className="text-[14px] leading-relaxed text-[#5C5A55] line-clamp-3 mt-1">
                    {triggerStep.content}
                  </p>
                </div>
              </div>
            </button>
          )}
        </div>

        <FlowConnectorHorizontal error={false} />

        {/* Column 2: Policy & Tools */}
        <div className="flex-[1.15] flex flex-col min-w-0">
          {runSteps.length === 0 ? (
            <div className="bg-white border border-[#E5E3DC] rounded-xl p-4 text-[14px] text-[#5C5A55]">
              Direct reply without tool execution.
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
                        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                          isErr
                            ? 'bg-[#FEE2E2] text-[#DC2626]'
                            : isMissing
                              ? 'bg-[#FEF3C7] text-[#B45309]'
                              : isDoc
                                ? 'bg-[#F3F1EC] text-[#111111]'
                                : 'bg-[#E0F2FE] text-[#0369A1]'
                        }`}
                      >
                        {isDoc ? (
                          <FileText className="w-5 h-5" />
                        ) : (
                          <Wrench className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-[15px] font-semibold text-[#111111] truncate">
                            {step.title}
                          </h3>
                          <span className="font-code text-xs text-[#5C5A55] shrink-0">
                            {step.duration_ms}ms
                          </span>
                        </div>
                        <p className="text-[13px] leading-snug text-[#5C5A55] line-clamp-2 mt-1 font-code">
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

        {/* Column 3: Agent Reply & Real Outcome */}
        <div className="flex-1 flex flex-col min-w-0">
          {replyStep && (
            <button
              type="button"
              onClick={() => onSelectStep(replyStep.id)}
              className={stepCardClass(replyStep)}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                    hasMismatch
                      ? 'bg-[#FEE2E2] text-[#DC2626]'
                      : 'bg-[#F2F7D6] text-[#3F520A]'
                  }`}
                >
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[15px] font-semibold text-[#111111]">
                    Agent replied
                  </h3>
                  <p className="text-[14px] leading-relaxed text-[#5C5A55] line-clamp-3 mt-1">
                    {replyStep.content}
                  </p>
                </div>
              </div>
            </button>
          )}

          <FlowConnectorVertical error={hasMismatch} />

          {/* Real Outcome Verification Card */}
          <div
            className={`rounded-xl border p-4 transition-all ${
              trace.outcome_record && !trace.outcome_record.verified
                ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                : trace.evaluation.verdict === 'uncertain'
                  ? 'border-[#FCD34D] bg-[#FFFBEB]'
                  : 'border-[#BBF7D0] bg-[#F2F7D6]/60'
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                  hasMismatch
                    ? 'bg-[#FEE2E2] text-[#DC2626]'
                    : trace.evaluation.verdict === 'uncertain'
                      ? 'bg-[#FEF3C7] text-[#B45309]'
                      : 'bg-white text-[#15803D]'
                }`}
              >
                {hasMismatch ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : trace.outcome_record ? (
                  <Database className="w-5 h-5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] font-semibold text-[#111111]">
                  {trace.outcome_record
                    ? `Actual DB: ${trace.outcome_record.resource}`
                    : 'Verification check'}
                </h3>
                <p className="text-[13px] text-[#2E2C29] mt-1 font-code break-words">
                  {trace.outcome_record
                    ? trace.outcome_record.actual_state
                    : trace.evaluation.verdict_reason}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Step Detail Panel — opens right here when any step is clicked */}
      {showInlineDetail && activeStep && (
        <div className="animate-fade-up bg-white border border-[#D1CEC5] rounded-xl p-5 shadow-md space-y-2.5">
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
