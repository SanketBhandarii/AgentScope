'use client';

import { InteractionTrace, TraceStep } from '@/types/agentScope';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileText,
  GitBranch,
  HelpCircle,
  MessageSquare,
  Wrench,
} from 'lucide-react';

interface ClayTraceCanvasProps {
  trace: InteractionTrace;
  selectedStepId?: string;
  onSelectStep: (stepId: string) => void;
}

export function ClayTraceCanvas({
  trace,
  selectedStepId,
  onSelectStep,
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

  const isSolved = trace.evaluation.verdict === 'solved';
  const isUncertain = trace.evaluation.verdict === 'uncertain';

  function stepCardClass(step: TraceStep) {
    const active = selectedStepId === step.id;
    return `w-full text-left bg-white rounded-xl p-4 transition-all border ${
      active
        ? 'border-2 border-[#0A0A0A] shadow-sm'
        : 'border-[#E5E3DC] hover:border-[#D1CEC5] shadow-xs'
    }`;
  }

  return (
    <div className="p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* Column 1: Trigger */}
      <div className="flex flex-col gap-3">
        <span className="text-xs font-medium text-[#5C5A55] text-center">
          Trigger
        </span>
        {triggerStep && (
          <button
            type="button"
            onClick={() => onSelectStep(triggerStep.id)}
            className={stepCardClass(triggerStep)}
          >
            <div className="flex items-start gap-3 mb-3">
              <div className="w-9 h-9 rounded-lg bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#111111] truncate">
                  {triggerStep.title}
                </h3>
                <p className="text-xs text-[#5C5A55] line-clamp-2 mt-0.5">
                  {triggerStep.content}
                </p>
              </div>
            </div>
            <div className="pt-2.5 border-t border-[#E5E3DC] flex items-center justify-between text-xs">
              <span className="text-[#5C5A55]">{trace.customer_name}</span>
              <span className="inline-flex items-center bg-[#F2F7D6] text-[#3F520A] px-2 py-0.5 rounded-full font-medium">
                {trace.agent_version}
              </span>
            </div>
          </button>
        )}
      </div>

      {/* Column 2: Run & Tools */}
      <div className="flex flex-col gap-3">
        <span className="text-xs font-medium text-[#5C5A55] text-center">
          Run
        </span>
        {runSteps.length === 0 ? (
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-4 text-xs text-[#5C5A55]">
            No intermediate tool or policy calls recorded.
          </div>
        ) : (
          runSteps.map((step) => {
            const isDoc = step.type === 'doc_lookup';
            const isErr = step.status === 'error';
            const isMissing = step.status === 'missing';
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onSelectStep(step.id)}
                className={stepCardClass(step)}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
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
                      <h3 className="text-sm font-semibold text-[#111111] truncate">
                        {step.title}
                      </h3>
                      <span className="font-code text-[11px] text-[#5C5A55] shrink-0">
                        {step.duration_ms}ms
                      </span>
                    </div>
                    <p className="text-xs text-[#5C5A55] line-clamp-2 mt-0.5 font-code">
                      {step.content}
                    </p>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Column 3: Route & Evidence Check */}
      <div className="flex flex-col gap-3">
        <span className="text-xs font-medium text-[#5C5A55] text-center">
          Verify
        </span>

        {replyStep && (
          <button
            type="button"
            onClick={() => onSelectStep(replyStep.id)}
            className={stepCardClass(replyStep)}
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#F3F1EC] text-[#B45309] flex items-center justify-center shrink-0">
                <GitBranch className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#111111]">
                  {replyStep.title}
                </h3>
                <p className="text-xs text-[#5C5A55] line-clamp-2 mt-0.5">
                  {replyStep.content}
                </p>
              </div>
            </div>
          </button>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div
            className={`bg-white border rounded-xl p-3.5 ${
              trace.outcome_record && !trace.outcome_record.verified
                ? 'border-[#FF6B78]'
                : 'border-[#E5E3DC]'
            }`}
          >
            <span className="inline-flex items-center gap-1 bg-[#F3F1EC] text-[#5C5A55] px-2 py-0.5 rounded-full text-[11px] font-medium mb-1.5">
              <Database className="w-3 h-3" />
              Outcome DB
            </span>
            <h4 className="text-xs font-semibold text-[#111111] truncate">
              {trace.outcome_record
                ? trace.outcome_record.resource
                : 'No DB record'}
            </h4>
            <p className="text-[11px] text-[#5C5A55] truncate mt-0.5">
              {trace.outcome_record
                ? trace.outcome_record.actual_state
                : 'Execution only'}
            </p>
          </div>

          <div className="bg-white border border-[#E5E3DC] rounded-xl p-3.5 shadow-xs">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium mb-1.5 ${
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
  );
}
