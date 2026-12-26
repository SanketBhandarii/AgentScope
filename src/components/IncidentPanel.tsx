import { useEffect, useState } from 'react';
import { ArrowUpRight, ChevronDown, RefreshCw } from 'lucide-react';
import type { InteractionTrace } from '@/types/agentScope';
import { api, Inspect, label, message } from './auditApi';

interface Report {
  interactions: number;
  confirmed_incidents: number;
  superseded_audits: number;
  confirmed_ids: string[];
  cleared_ids: string[];
  verdict_counts: Record<string, number>;
  uncertain_ids: string[];
  affected_interactions: number;
  interactions_by_version: Record<string, number>;
  incidents: {
    key: string;
    subject: string;
    category: string;
    priority: string;
    next_step: string;
    affected_interactions: number;
    affected_by_version: Record<string, number>;
    findings: { trace_id: string; step_ids: string[]; reason: string; agent_version: string }[];
  }[];
  tools: Record<
    string,
    { attempts: number; failed_attempts: number; inconclusive_attempts: number }
  >;
  refund_exposure: {
    outstanding_by_currency: Record<string, string>;
    unquantified_trace_ids: string[];
  };
}

export function IncidentPanel({
  traces,
  initialSource, onSource,
  inspect,
}: {
  traces: InteractionTrace[];
  initialSource: string;
  onSource: (key: 'external'|'sandbox'|'probe'|'demo'|'legacy') => void;
  inspect: Inspect;
}) {
  const sourceNames: Record<string, string> = {
    external: 'Imports & webhooks',
    sandbox: 'Chatbot tests (simulated)',
    demo: 'Demo data',
    probe: 'Policy probes',
    legacy: 'Legacy records',
  };
  const eligible = traces.filter((t) => !t.suite_id && !t.replay_mode);
  const sourceOf = (t: InteractionTrace) =>
    ['audit', 'webhook'].includes(t.origin) ? 'external' : t.origin;
  const available = Object.keys(sourceNames).filter((k) => eligible.some((t) => sourceOf(t) === k));
  const scope = Object.hasOwn(sourceNames, initialSource) ? initialSource : 'external';
  if (!available.includes(scope)) available.unshift(scope);
  const versions = [
    ...new Set(eligible.filter((t) => sourceOf(t) === scope).map((t) => t.agent_version)),
  ];
  const [selectedVersion, setVersion] = useState('');
  const version = versions.length > 1 && versions.includes(selectedVersion) ? selectedVersion : '';
  const [refresh, reload] = useState(0);
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState('');
  const latest = traces.length + ':' + (traces[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (busy) return;
    let active = true;
    api<Report>(
      'incidents?scope=' + scope + (version ? '&agent_version=' + encodeURIComponent(version) : ''),
    )
      .then((data) => {
        if (active) {
          setReport(data);
          setError('');
        }
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [scope, version, latest, refresh, busy]);
  const byId = new Map(traces.map((t) => [t.id, t]));
  async function update(ids: string[], restore = false) {
    if (busy || !ids.length) return;
    const count = ids.length;
    const target = count === 1 ? (byId.get(ids[0])?.title || ids[0]) : count + ' confirmed incidents';
    if (!window.confirm((restore ? 'Restore ' : 'Remove ') + target + ' ' +
      (restore ? 'to' : 'from') + ' incident review?\n' + sourceNames[scope] + ' · ' +
      (version || 'All versions') + '\nOriginal conversations and release results will be kept.')) return;
    setBusy(true);
    setNotice('');
    try {
      const next = await api<Report>('incidents/update', {
        scope, agent_version: version || null, trace_ids: ids, action: restore ? 'restore' : 'clear',
      });
      setReport(next);
      setNotice(count + (count === 1 ? ' incident ' : ' incidents ') + (restore ? 'restored.' : 'removed from review.'));
    } catch (e) {
      setNotice(message(e));
    } finally {
      setBusy(false);
    }
  }
  function title(id: string) {
    const trace = byId.get(id);
    return trace?.steps.find(step => step.type === 'user_message')?.content || trace?.title || id;
  }
  const reviews = report?.uncertain_ids ?? [];
  const balance = Object.entries(report?.refund_exposure.outstanding_by_currency ?? {});
  return (
    <section className="audit incident-review">
      <div className="audit-row">
        <div>
          <h1>Incident review</h1>
          <p>Failed and fake success count once each. Uncertain cases are separate. Version tests and replays are excluded.</p>
        </div>
        <div className="audit-actions">
          {available.length > 1 ? (
            <select
              disabled={busy}
              aria-label="Trace source"
              value={scope}
              onChange={(e) => {
                onSource(e.target.value as Parameters<typeof onSource>[0]);
                setNotice('');
                setReport(undefined);
                setVersion('');
              }}
            >
              {available.map((k) => (
                <option key={k} value={k}>
                  {sourceNames[k]}
                </option>
              ))}
            </select>
          ) : (
            <span className="audit-tag">{sourceNames[scope]}</span>
          )}
          {versions.length > 1 && (
            <select
              disabled={busy}
              aria-label="Agent version"
              value={version}
              onChange={(e) => {
                setVersion(e.target.value);
                setNotice('');
                setReport(undefined);
              }}
            >
              <option value="">All versions</option>
              {versions.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          )}
          <button className="!text-red-700" disabled={busy || !!error || !report?.confirmed_ids.length}
            onClick={() => report && update(report.confirmed_ids)}>
            Clear all open ({report?.confirmed_ids.length ?? 0})
          </button>
          <button disabled={busy} aria-label="Refresh incidents" onClick={() => reload(refresh + 1)}>
            <RefreshCw size={16} />
          </button>
        </div>
      </div>
      {notice && <p role="status">{notice}</p>}
      {error ? (
        <p role="alert">{error}</p>
      ) : !report ? (
        <p>Loading incidents…</p>
      ) : (
        <>
          <div className="audit-grid">
            <article>
              <small>Confirmed incidents</small>
              <strong>
                {report.confirmed_incidents} / {report.interactions}
              </strong>
              <p>
                {report.verdict_counts.failed ?? 0} failed ·{' '}
                {report.verdict_counts.fake_success ?? 0} fake success
              </p>
              <p><b>{report.confirmed_ids.length} open · {report.cleared_ids.length} cleared</b></p>
            </article>
            <article>
              <small>Uncertain</small>
              <strong>{reviews.length}</strong>
              <p>Includes refusals and missing evidence</p>
            </article>
            <article>
              <small>Solved</small>
              <strong>{report.verdict_counts.solved ?? 0}</strong>
              <p>Confirmed by the recorded evaluation</p>
            </article>
          </div>
          {report.superseded_audits > 0 && <p>Only the latest evaluation per external ID and version is counted. {report.superseded_audits} older evaluations excluded.</p>}
          <details open={report.confirmed_ids.length > 0}>
            <summary><b>Open incidents</b><span>{report.confirmed_ids.length}</span><ChevronDown size={16} /></summary>
            <p>Clearing moves cases out of the review queue. To permanently delete a conversation and its verdict, use Interactions.</p>
            <div className="max-h-64 overflow-y-auto">
              {report.confirmed_ids.map(id => {
                const t = byId.get(id);
                return <div key={id} className="audit-row border-t border-stone-100 py-2">
                  <div><b>{title(id)}</b><p>{t?.agent_version} · {label(t?.evaluation.verdict || '')} · {t?.created_at}</p></div>
                  <div className="audit-actions">
                    <button onClick={() => inspect(id)}>Inspect ↗</button>
                    <button className="!text-red-700" disabled={busy} onClick={() => update([id])}>Clear</button>
                  </div>
                </div>;
              })}
            </div>
          </details>
          {report.cleared_ids.length > 0 && (
            <details>
              <summary><b>Cleared incidents</b><span>{report.cleared_ids.length} included in totals</span><ChevronDown size={16} /></summary>
              <button disabled={busy} onClick={() => update(report.cleared_ids, true)}>Restore all</button>
              <div className="max-h-64 overflow-y-auto">
                {report.cleared_ids.map(id => (
                  <div key={id} className="audit-row border-t border-stone-100 py-2">
                    <span>{title(id)} · {byId.get(id)?.agent_version} · {byId.get(id)?.created_at}</span>
                    <button disabled={busy} onClick={() => update([id], true)}>Restore</button>
                  </div>
                ))}
              </div>
            </details>
          )}
          {reviews.length > 0 && (
            <details>
              <summary>
                <b>Uncertain interactions</b>
                <span>{reviews.length} chats</span>
                <ChevronDown size={16} />
              </summary>
              <p>Check for missing evidence, unavailable tools or a valid refusal.</p>
              <div className="max-h-72 overflow-y-auto">
                {reviews.map((id) => {
                  const t = byId.get(id);
                  return (
                    <div key={id} className="audit-row border-t border-stone-100 py-2">
                      <div>
                        <b>{title(id)}</b>
                        <p>
                          {t?.steps.at(-1)?.title} · {t?.agent_version}
                        </p>
                      </div>
                      <button onClick={() => inspect(id)}>Inspect ↗</button>
                    </div>
                  );
                })}
              </div>
            </details>
          )}
          <div className="audit-split">
            <div className="audit-stack">
              <h2>Findings by priority</h2>
              <p>
                {report.incidents.length} groups across {report.affected_interactions} interactions.
                Cleared cases are excluded below. One chat can have multiple findings, including missing evidence or a recovered tool
                error.
              </p>
              {!report.incidents.length && (
                <article>
                  {report.interactions
                    ? 'No issues detected in this selection.'
                    : 'No interactions in this selection. Choose another source or import a dataset.'}
                </article>
              )}
              {report.incidents.map((item, i) => (
                <details key={scope + version + item.key} open={i === 0}>
                  <summary>
                    <span className="audit-tag" data-status={item.priority}>
                      {item.priority}
                    </span>
                    <b>
                      {label(item.subject)} · {label(item.category)}
                    </b>
                    <span className="ml-auto">{item.affected_interactions}</span>
                    <ChevronDown size={16} />
                  </summary>
                  <div className="audit-body">
                    <p>{item.next_step}</p>
                    {Object.entries(item.affected_by_version).map(([v, n]) => (
                      <span className="audit-tag" key={v}>
                        {v} · {n} / {report.interactions_by_version[v]}
                      </span>
                    ))}
                    {item.findings.map((f) => (
                      <button
                        className="audit-link"
                        key={f.trace_id}
                        onClick={() => inspect(f.trace_id, f.step_ids[0])}
                      >
                        <span>
                          <b>{title(f.trace_id)}</b>
                          <p>
                            {f.agent_version} · {f.reason}
                          </p>
                        </span>
                        <ArrowUpRight size={16} />
                      </button>
                    ))}
                  </div>
                </details>
              ))}
            </div>
            <aside className="audit-stack">
              {(balance.length > 0 || report.refund_exposure.unquantified_trace_ids.length > 0) && (
                <article>
                  <small>Recorded outstanding refunds</small>
                  <strong>{balance.map(([c, n]) => c + ' ' + n).join(' · ') || 'Unknown'}</strong>
                  <p>
                    {report.refund_exposure.unquantified_trace_ids.length} without a reliable amount
                  </p>
                </article>
              )}
              <h2>Tool reliability</h2>
              <article>
                {!Object.keys(report.tools).length && <p>No tool results recorded.</p>}
                {Object.entries(report.tools).map(([name, t]) => (
                  <div key={name} className="mb-4">
                    <div className="audit-row">
                      <b>{name}</b>
                      <span>
                        {t.failed_attempts} / {t.attempts} failed
                      </span>
                    </div>
                    <div className="audit-bar">
                      <div style={{ width: (100 * t.failed_attempts) / t.attempts + '%' }} />
                    </div>
                    <p>{t.inconclusive_attempts} inconclusive</p>
                  </div>
                ))}
                <p>
                  A retry can recover from an error. Check the final outcome before assigning
                  impact.
                </p>
              </article>
            </aside>
          </div>
        </>
      )}
    </section>
  );
}
