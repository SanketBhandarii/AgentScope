'use client';

import { useEffect, useState } from 'react';
import { SearchCheck } from 'lucide-react';
import type { InteractionTrace } from '@/types/agentScope';
import { api } from './auditApi';

interface Diagnosis {
  summary: string;
}

export function RootCausePanel({ trace }: { trace: InteractionTrace }) {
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
        <p className="mt-2 leading-relaxed">{result.summary}</p>
      )}
    </section>
  );
}
