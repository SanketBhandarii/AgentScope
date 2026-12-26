'use client';

import { useEffect, useState } from 'react';
import { SearchCheck } from 'lucide-react';
import type { InteractionTrace } from '@/types/agentScope';
import { api } from './auditApi';

interface Diagnosis {
  title: string;
  explanation: string;
  basis: string;
  evidence: string;
  action: string;
  step_ids: string[];
}

export function RootCausePanel({ trace, select }: { trace: InteractionTrace; select: (id: string) => void }) {
  const [result, setResult] = useState<Diagnosis | null>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    api<Diagnosis>('traces/' + encodeURIComponent(trace.id) + '/diagnosis')
      .then(value => { if (active) setResult(value); })
      .catch(() => { if (active) setResult(null); });
    return () => { active = false; };
  }, [trace.id, retry]);

  return (
    <section aria-label="Root cause analysis" className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 text-sm text-stone-800 [overflow-wrap:anywhere]">
      <h3 className="flex items-center gap-2 font-display text-lg font-semibold">
        <SearchCheck size={21} className="text-blue-700" />
        {trace.evaluation.verdict === 'uncertain' ? 'Why this is uncertain' : 'Root cause analysis'}
      </h3>
      {result === undefined ? <p role="status">Checking saved evidence…</p> : result === null ? (
        <p role="alert">Could not load the evidence. <button className="underline" onClick={() => {
          setResult(undefined); setRetry(n => n + 1);
        }}>Retry</button></p>
      ) : (
        <>
          <h4 className="mt-4 text-base font-semibold">{result.title}</h4>
          <p className="mt-1 leading-relaxed">{result.explanation}</p>
          <div className="mt-4 rounded-xl bg-blue-50 p-4 text-blue-950">
            <p className="font-semibold">{result.basis}</p>
            {result.evidence && <p className="mt-1 whitespace-pre-wrap">{result.evidence}</p>}
            <div className="flex flex-wrap gap-2 mt-3">
              {trace.steps.map((step, i) => result.step_ids.includes(step.id) && (
                <button key={step.id} className="rounded-lg bg-white px-3 py-2 border border-blue-200 text-blue-800 hover:bg-blue-100 text-left"
                  onClick={() => select(step.id)}>Step {i + 1} · {step.title} ↑</button>
              ))}
            </div>
          </div>
          {result.action && <p className="mt-4"><b>Recommended action</b> — {result.action}</p>}
          <p className="mt-3 text-xs text-stone-600">Original evaluation · {trace.evaluation.evaluation_method}</p>
          {trace.evaluation.evaluation_method.startsWith('Hybrid') && (
            <details className="mt-3 text-stone-700">
              <summary className="cursor-pointer font-medium">Original AI suggestions for review</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {trace.evaluation.root_cause_fix.recommended_steps.map((step, i) => <li key={i}>{step}</li>)}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}
