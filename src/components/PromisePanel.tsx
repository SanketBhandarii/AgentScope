import { useEffect, useState } from 'react';
import type { InteractionTrace } from '@/types/agentScope';
import { api, message } from './auditApi';

type Report = {
  status: string;
  checks: {
    action: string;
    claim: string;
    status: string;
    source_step_id: string;
    order_id?: string;
    evidence_step_ids: string[];
    outcome_resource?: string;
    reason: string;
  }[];
};
export function PromisePanel({
  trace,
  select,
}: {
  trace: InteractionTrace;
  select: (id: string) => void;
}) {
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    api<Report>('traces/' + encodeURIComponent(trace.id) + '/promises')
      .then((data) => {
        if (live) setReport(data);
      })
      .catch((e) => {
        if (live) setError(message(e));
      });
    return () => {
      live = false;
    };
  }, [trace.id]);
  if (error) return <p role="alert">{error}</p>;
  if (!report?.checks.length) return null;
  return (
    <div className="audit embedded">
      <article className="audit-stack">
        <div className="audit-row">
          <h2>Promise vs reality</h2>
          <span className="audit-tag" data-status={report.status}>
            {report.status}
          </span>
        </div>
        {report.checks.map((c, i) => (
          <div className="audit-claim" key={i}>
            <div>
              <span className="audit-tag" data-status={c.status}>
                {c.status}
              </span>
              <b>
                {c.action} {c.order_id && ' · #' + c.order_id}
              </b>
            </div>
            <div>
              <b>“{c.claim}”</b>
              <p>{c.reason}</p>
              {c.outcome_resource && (
                <p>
                  {c.outcome_resource} · {trace.outcome_record?.actual_state}
                </p>
              )}
              <div className="audit-actions mt-2">
                {[c.source_step_id, ...c.evidence_step_ids].map((id, j) => (
                  <button key={id + j} onClick={() => select(id)}>
                    {j === 0 ? 'View statement' : trace.steps.find((s) => s.id === id)?.title || id}{' '}
                    ↓
                  </button>
                ))}
              </div>
            </div>
          </div>
        ))}
      </article>
    </div>
  );
}
