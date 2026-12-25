import { useEffect, useState } from 'react';
import { ArrowUpRight, ChevronDown, RefreshCw } from 'lucide-react';
import type { InteractionTrace } from '@/types/agentScope';
import { api, Inspect, label, message } from './auditApi';

interface Report {
  interactions: number;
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
  inspect,
}: {
  traces: InteractionTrace[];
  inspect: Inspect;
}) {
  const [scope, setScope] = useState(
    traces.some((t) => !t.suite_id && ['audit', 'webhook'].includes(t.origin))
      ? 'external'
      : 'demo',
  );
  const [version, setVersion] = useState('');
  const [refresh, reload] = useState(0);
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState('');
  const latest = traces[0]?.id;
  useEffect(() => {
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
  }, [scope, version, latest, refresh]);
  const versions = [
    ...new Set(
      traces
        .filter(
          (t) =>
            !t.suite_id &&
            (scope === 'external' ? ['audit', 'webhook'].includes(t.origin) : t.origin === scope),
        )
        .map((t) => t.agent_version),
    ),
  ];
  const balance = Object.entries(report?.refund_exposure.outstanding_by_currency ?? {});
  return (
    <section className="audit">
      <div className="audit-row">
        <div>
          <h1>Incident review</h1>
          <p>Find repeated failures and inspect the records behind them.</p>
        </div>
        <div className="audit-actions">
          <select
            aria-label="Trace source"
            value={scope}
            onChange={(e) => {
              setScope(e.target.value);
              setReport(undefined);
              setVersion('');
            }}
          >
            <option value="external">Imported & webhook</option>
            <option value="demo">Demo data</option>
            <option value="sandbox">Sandbox</option>
            <option value="probe">Policy probes</option>
            <option value="legacy">Legacy records</option>
          </select>
          <select
            aria-label="Agent version"
            value={version}
            onChange={(e) => {
              setVersion(e.target.value);
              setReport(undefined);
            }}
          >
            <option value="">All versions</option>
            {versions.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <button aria-label="Refresh incidents" onClick={() => reload(refresh + 1)}>
            <RefreshCw size={16} />
          </button>
        </div>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !report ? (
        <p>Loading incidents…</p>
      ) : (
        <>
          <div className="audit-grid">
            <article>
              <small>Affected interactions</small>
              <strong>
                {report.affected_interactions} / {report.interactions}
              </strong>
              <p>Includes failed tool attempts</p>
            </article>
            <article>
              <small>High priority</small>
              <strong>{report.incidents.filter((i) => i.priority === 'high').length}</strong>
              <p>{report.incidents.length} groups across this selection</p>
            </article>
            <article>
              <small>Recorded outstanding refunds</small>
              <strong>{balance.map(([c, n]) => c + ' ' + n).join(' · ') || 'Unknown'}</strong>
              <p>
                {report.refund_exposure.unquantified_trace_ids.length}{' '}
                {report.refund_exposure.unquantified_trace_ids.length === 1 ? 'trace' : 'traces'}{' '}
                without a reliable amount
              </p>
            </article>
          </div>
          <div className="audit-split">
            <div className="audit-stack">
              <h2>Issues by priority</h2>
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
                          <b>{traces.find((t) => t.id === f.trace_id)?.title || f.trace_id}</b>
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
