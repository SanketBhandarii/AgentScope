'use client';

import { useEffect, useState } from 'react';
import type { InteractionTrace } from '@/types/agentScope';
import { api } from './auditApi';

interface Diagnosis {
  title: string;
  explanation: string;
  basis: string;
  evidence: string;
  action: string;
  step_ids: string[];
  summary: string;
}

function cleanText(text: string): string {
  return text.replace(/\s*\[Policy\]/gi, '').replace(/\s{2,}/g, ' ').trim();
}

export function RootCausePanel({ trace }: { trace: InteractionTrace }) {
  const [result, setResult] = useState<Diagnosis | null>();
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    api<Diagnosis>('traces/' + encodeURIComponent(trace.id) + '/diagnosis')
      .then((value) => {
        if (active) setResult(value);
      })
      .catch(() => {
        if (active) setResult(null);
      });
    return () => {
      active = false;
    };
  }, [trace.id, retry]);

  const isUncertain = trace.evaluation.verdict === 'uncertain';
  const borderClass = isUncertain ? 'border-[#FCD34D]' : 'border-[#FCA5A5]';

  const errorStep =
    trace.steps.find((s) => s.type === 'tool_result' && (s.status === 'error' || s.status === 'missing')) ||
    trace.steps.find((s) => s.status === 'error' || s.status === 'missing');

  return (
    <section
      aria-label="Root cause analysis"
      className={`rounded-2xl border ${borderClass} bg-white p-6 text-[#111111] [overflow-wrap:anywhere] space-y-3`}
    >
      <h3 className="font-display text-lg font-semibold text-[#111111]">
        {isUncertain ? 'Why this is uncertain' : 'Why this failed'}
      </h3>

      {result === undefined ? (
        <p role="status" className="text-sm text-[#5C5A55]">
          Checking saved evidence…
        </p>
      ) : result === null ? (
        <p role="alert" className="text-sm text-[#B91C1C]">
          Could not load the evidence.{' '}
          <button
            type="button"
            className="underline font-medium cursor-pointer"
            onClick={() => {
              setResult(undefined);
              setRetry((n) => n + 1);
            }}
          >
            Retry
          </button>
        </p>
      ) : (
        <div className="space-y-3">
          <p className="text-[15px] leading-relaxed text-[#1E1D1A]">
            <strong className="font-semibold text-[#111111]">{cleanText(result.title)}.</strong>{' '}
            {cleanText(result.explanation)}
          </p>

          {errorStep && (
            <p
              className={`rounded-xl px-4 py-3 text-sm leading-relaxed ${
                isUncertain
                  ? 'bg-[#FFFBEB] text-[#92400E]'
                  : 'bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              <strong className="font-semibold">
                {errorStep.title}:{' '}
              </strong>
              {cleanText(errorStep.content)}
            </p>
          )}

          {trace.outcome_record && !trace.outcome_record.verified && (
            <p className="text-sm text-[#5C5A55]">
              <span className="font-medium text-[#111111]">
                {trace.outcome_record.resource}:{' '}
              </span>
              Expected {trace.outcome_record.expected_state}, recorded{' '}
              {trace.outcome_record.actual_state}.
            </p>
          )}

          {result.action && (
            <p className="text-sm text-[#5C5A55] pt-1">
              <span className="font-medium text-[#111111]">How to fix: </span>
              {cleanText(result.action)}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
