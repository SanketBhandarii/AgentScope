import { useEffect, useState } from 'react';
import { BookOpenCheck, ArrowDown } from 'lucide-react';
import { api, message } from './auditApi';
import styles from './GroundingPanel.module.css';

interface Passage {
  source: string;
  step_id: string | null;
  text: string;
  relation: string;
  freshness: string;
}
interface Report {
  checked_on: string;
  policy_available: boolean;
  claims: {
    text: string;
    step_id: string;
    status: string;
    passages: Passage[];
    citations: Record<string, string>;
  }[];
}
const explanation: Record<string, string> = {
  contradicted: 'The evaluation policy gives a different eligibility window.',
  unsupported: 'No matching evidence was found. This statement may still be true.',
  conflicting: 'The records disagree. Confirm the applicable policy before relying on this reply.',
  supported: 'The recorded wording or eligibility window matches a source.',
};

export function GroundingPanel({ id, select }: { id: string; select: (step: string) => void }) {
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    api<Report>('traces/' + encodeURIComponent(id) + '/grounding')
      .then((value) => {
        if (current) setReport(value);
      })
      .catch((e) => {
        if (current) setError(message(e));
      });
    return () => {
      current = false;
    };
  }, [id, attempt]);
  if (error)
    return (
      <div role="alert">
        {error}{' '}
        <button
          onClick={() => {
            setError('');
            setAttempt(attempt + 1);
          }}
        >
          Retry evidence check
        </button>
      </div>
    );
  if (!report) return <p role="status">Checking recorded sources…</p>;
  if (!report.claims.length)
    return (
      <p className="text-sm text-stone-600">
        Policy grounding · No supported claim patterns detected in this reply.
      </p>
    );
  return (
    <section className={styles.panel} aria-label="Knowledge grounding">
      <header>
        <h2>
          <BookOpenCheck size={19} />
          Knowledge grounding
        </h2>
        <span>Local checks · {report.checked_on} UTC</span>
      </header>
      <p>
        {report.policy_available
          ? 'Compared with the policy used at evaluation and prior document lookups.'
          : 'Historical policy unavailable. Only prior document lookups can support these claims.'}
      </p>
      <div className={styles.strip} aria-label="Claim status overview">
        {report.claims.map((c, i) => (
          <span key={i} data-state={c.status} title={c.status} />
        ))}
      </div>
      {report.claims.map((claim, i) => (
        <article key={i}>
          <div className={styles.row}>
            <b data-state={claim.status}>{claim.status}</b>
            <button onClick={() => select(claim.step_id)}>
              View reply <ArrowDown size={14} />
            </button>
          </div>
          <h3>“{claim.text}”</h3>
          <p>{explanation[claim.status]}</p>
          {Object.entries(claim.citations).map(([ref, status]) => (
            <span className={styles.cite} key={ref} data-state={status}>
              [{ref}] · {status}
            </span>
          ))}
          <div className={styles.grid}>
            {claim.passages.map((p, j) => (
              <blockquote key={j}>
                <div className={styles.row}>
                  <strong>{p.source}</strong>
                  <b data-state={p.relation}>{p.relation}</b>
                </div>
                <div>{p.text}</div>
                {p.step_id && (
                  <button onClick={() => select(p.step_id!)}>
                    View lookup · {p.freshness === 'unknown' ? 'expiry unknown' : p.freshness}{' '}
                    <ArrowDown size={14} />
                  </button>
                )}
              </blockquote>
            ))}
          </div>
        </article>
      ))}
    </section>
  );
}
