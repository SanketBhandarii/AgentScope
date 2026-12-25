import { useState } from 'react';
import { ArrowRight, ArrowUpRight, FlaskConical } from 'lucide-react';
import { api, label, message } from './auditApi';
import type { InteractionTrace } from '@/types/agentScope';

type Evidence = { status: string; passages: string[] };
type Report = {
  traces: number;
  affected_traces: number;
  unavailable: number;
  no_claims: number;
  counts: Record<string, number>;
  rows: {
    trace_id: string;
    step_id: string;
    title: string;
    claim: string;
    version: string;
    origin: string;
    change: string;
    before: Evidence;
    after: Evidence;
    citation_issues: Record<string, string>;
  }[];
};
const groups = ['new_risk', 'new_support', 'review', 'unchanged'];
export function PolicyImpact({ policy, traces }: { policy: string; traces: InteractionTrace[] }) {
  const [draft, setDraft] = useState(policy);
  const [scope, setScope] = useState('all');
  const [version, setVersion] = useState('');
  const [filter, setFilter] = useState('');
  const [result, setResult] = useState<Report>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  function clear() {
    setResult(undefined);
    setError('');
    setFilter('');
  }
  async function run() {
    clear();
    setBusy(true);
    try {
      setResult(
        await api<Report>('policy/impact', { draft, scope, agent_version: version || null }),
      );
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  const rows = result?.rows.filter((r) => !filter || r.change === filter) ?? [];
  return (
    <section className="audit">
      <div>
        <h1>Policy impact</h1>
        <p>Would the same replies still be supported under a different policy?</p>
      </div>
      <article className="!bg-[#151b26] !text-white audit-stack">
        <div className="audit-row">
          <h2>Draft policy</h2>
          <span className="text-xs text-slate-300">
            Local simulation · No changes to live settings
          </span>
        </div>
        <fieldset disabled={busy} className="audit-stack">
          <textarea
            className="!bg-[#202937] !border-slate-600 font-code !leading-relaxed"
            rows={7}
            aria-label="Draft policy"
            value={draft}
            onChange={(e) => {
              clear();
              setDraft(e.target.value);
            }}
          />
          <div className="audit-row text-stone-900">
            <div className="audit-actions">
              <select
                aria-label="Source"
                value={scope}
                onChange={(e) => {
                  clear();
                  setScope(e.target.value);
                }}
              >
                <option value="all">All saved traces</option>
                <option value="external">External interactions</option>
                <option value="sandbox">Sandbox</option>
                <option value="suite">Test suites</option>
              </select>
              <select
                aria-label="Version"
                value={version}
                onChange={(e) => {
                  clear();
                  setVersion(e.target.value);
                }}
              >
                <option value="">All versions</option>
                {[...new Set(traces.map((t) => t.agent_version))].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </div>
            <div className="audit-actions">
              <button
                onClick={() => {
                  clear();
                  setDraft(policy);
                }}
              >
                Reset to current policy
              </button>
              <button className="primary" disabled={!draft.trim()} onClick={run}>
                <FlaskConical size={16} />
                {busy ? 'Checking claims…' : 'Simulate impact'}
              </button>
            </div>
          </div>
        </fieldset>
      </article>
      <p>
        Each reply is compared with its original policy evidence and your draft. This checks exact
        wording and simple English eligibility windows. Retrieved documents and other evaluation
        dimensions stay unchanged.
      </p>
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <div className="audit-grid" role="status">
            <article>
              <small>Affected traces</small>
              <strong>
                {result.affected_traces} / {result.traces - result.unavailable - result.no_claims}
              </strong>
              <p>{result.traces} traces in scope</p>
            </article>
            <article>
              <small>Claims checked</small>
              <strong>{result.rows.length}</strong>
              <p>{result.no_claims} traces without recognized claims</p>
            </article>
            <article>
              <small>Missing historical policy</small>
              <strong>{result.unavailable}</strong>
              <p>Excluded from comparison</p>
            </article>
          </div>
          {!result.rows.length ? (
            <article>
              No comparable statements. Import a policy example or broaden your filters.
            </article>
          ) : (
            <>
              <div className="audit-actions">
                {['', ...groups].map((g) => (
                  <button
                    key={g}
                    aria-pressed={filter === g}
                    className={filter === g ? 'primary capitalize' : 'capitalize'}
                    onClick={() => setFilter(g)}
                  >
                    {g ? label(g) + ' · ' + (result.counts[g] || 0) : 'All claims'}
                  </button>
                ))}
              </div>
              {!rows.length && <p>No claims match this filter.</p>}
              {rows.map((r, i) => (
                <article key={i} className="audit-stack">
                  <div className="audit-row">
                    <span>
                      <span
                        className="audit-tag"
                        data-status={
                          r.change === 'new_risk'
                            ? 'high'
                            : r.change === 'new_support'
                              ? 'verified'
                              : 'neutral'
                        }
                      >
                        {label(r.change)}
                      </span>
                      {r.origin} · {r.version} · {r.title}
                    </span>
                    <a
                      className="inline-flex items-center"
                      href={'/studio?trace=' + encodeURIComponent(r.trace_id)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Inspect original <ArrowUpRight size={15} />
                    </a>
                  </div>
                  <h2>“{r.claim}”</h2>
                  <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] items-center">
                    {[r.before, r.after].map((ev, index) => (
                      <div key={index} className="contents">
                        {index === 1 && (
                          <ArrowRight className="rotate-90 md:rotate-0 text-stone-500" size={18} />
                        )}
                        <div className="rounded-xl bg-stone-50 p-4 self-stretch">
                          <div className="audit-row mb-2">
                            <b>{index ? 'Draft policy' : 'Original policy'}</b>
                            <span
                              className="audit-tag"
                              data-status={
                                ev.status === 'supported'
                                  ? 'verified'
                                  : ev.status === 'unsupported'
                                    ? 'unverified'
                                    : ev.status
                              }
                            >
                              {ev.status}
                            </span>
                          </div>
                          {ev.passages.length ? (
                            ev.passages.map((s, j) => <p key={j}>{s}</p>)
                          ) : (
                            <p>No relevant passage found.</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  {Object.entries(r.citation_issues).map(([ref, status]) => (
                    <p key={ref}>
                      Original citation [{ref}] remains {status}.
                    </p>
                  ))}
                </article>
              ))}
            </>
          )}
        </>
      )}
    </section>
  );
}
