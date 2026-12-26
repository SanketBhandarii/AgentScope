import { useState } from 'react';
import { Play, GitCompareArrows } from 'lucide-react';
import type { InteractionTrace, RegressionTest } from '@/types/agentScope';
import { api, duration, Inspect, label, message, money } from './auditApi';

type Metric = {
  change_percent: number | null;
  pairs: number;
  baseline_mean: number | null;
  candidate_mean: number | null;
};
type Report = {
  rules: { suite_id: string; baseline: string; candidate: string };
  decision: string;
  matched_pairs: number;
  citation_pairs: number;
  baseline_cited: number;
  candidate_cited: number;
  baseline_counts: Record<string, number>;
  candidate_counts: Record<string, number>;
  blockers: string[];
  evidence_gaps: string[];
  baseline_resolution_rate: number | null;
  candidate_resolution_rate: number | null;
  latency_ms: Metric;
  resolution_delta_percentage_points: number | null;
  regression_rate: number | null;
  improvement_rate: number | null;
  cost_usd: Metric;
  cases: {
    case_id: string;
    baseline_id: string;
    candidate_id: string;
    baseline_verdict: string;
    candidate_verdict: string;
    change: string;
    new_failures: string[];
    fixed_failures: string[];
  }[];
  excluded: { case_id: string; reason: string }[];
};
const percent = (v: number | null) => (v == null ? 'Unknown' : (100 * v).toFixed(1) + '%');
function delta(value: number | null, unit = '%') {
  if (value == null) return 'Change unavailable';
  const rounded = Number(value.toFixed(1));
  return (rounded > 0 ? '+' : '') + rounded.toFixed(1) + unit;
}

function Answer({
  trace,
  version,
  verdict,
  inspect,
  id,
}: {
  trace?: InteractionTrace;
  version: string;
  verdict: string;
  inspect: Inspect;
  id: string;
}) {
  const last = trace?.steps.filter((s) => s.type === 'final_reply').at(-1);
  const metrics = trace?.evaluation.metrics;
  return (
    <div className="min-w-0 rounded-xl border border-stone-200 p-4 space-y-3">
      <div className="audit-row">
        <button onClick={() => inspect(id)}>
          {version} · {label(verdict)} ↗
        </button>
        <small>{metrics?.latency_ms === 0 ? '<1 ms' : duration(metrics?.latency_ms ?? null)}</small>
      </div>
      <p className="whitespace-pre-wrap break-words !text-stone-900">
        {last?.content || 'Open the trace to inspect the reply.'}
      </p>
      <div className="text-xs text-stone-500">
        {last?.title}{' '}
        {metrics?.tokens_used != null && ' · ' + metrics.tokens_used + ' agent tokens'}
      </div>
      {trace && <p className="text-xs">{trace.evaluation.dimensions.task_completion.summary} · {trace.evaluation.evaluation_method}</p>}
      {trace && (
        <details>
          <summary className="cursor-pointer text-sm font-medium">Evaluation evidence</summary>
          {Object.entries(trace.evaluation.dimensions).map(([key, dim]) => (
            <p key={key} className="mt-2">
              <b>
                {label(key)} · {dim.status}
              </b>{' '}
              {dim.summary}
            </p>
          ))}
        </details>
      )}
    </div>
  );
}

type Props = {
  traces: InteractionTrace[];
  tests: RegressionTest[];
  active: string[];
  inspect: Inspect;
  sync: () => Promise<void>;
  proposal: string;
};

export function ReleasePanel({ traces, tests, active, inspect, sync, proposal }: Props) {
  const byId = new Map(traces.map((t) => [t.id, t]));
  const suites = [...new Set(traces.flatMap((t) => (t.suite_id ? [t.suite_id] : [])))];
  const sources = traces.filter(
    (t) =>
      t.origin === 'sandbox' &&
      !t.steps.some(
        (s) =>
          s.metadata?.execution_error || s.content === 'GEMINI_API_KEY not configured on backend.',
      ),
  );
  const [tab, setTab] = useState(proposal || !suites.length ? 'run' : 'compare');
  const [suite, setSuite] = useState(suites[0] || '');
  const versions = [
    ...new Set(traces.filter((t) => t.suite_id === suite).map((t) => t.agent_version)),
  ].sort();
  const [left, setLeft] = useState('');
  const [right, setRight] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [rule, setRule] = useState(proposal);
  const [report, setReport] = useState<Report>();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [approved, setApproved] = useState(false);
  const tested = traces.find(
    (t) =>
      t.origin === 'regression' &&
      t.suite_id === report?.rules.suite_id &&
      t.agent_version === 'v2.0',
  )?.proposed_rule;
  async function perform(action: () => Promise<void>, status: string) {
    setBusy(status);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy('');
    }
  }
  async function run() {
    setReport(undefined);
    setApproved(false);
    const { job_id } = await api<{ job_id: string }>('regression-tests/jobs', {
      trace_ids: selected,
      proposed_rule: rule,
    });
    for (;;) {
      await new Promise((resolve) => setTimeout(resolve, 1800));
      const job = await api<{ status: string; detail?: string; report: Report }>(
        'regression-tests/jobs/' + job_id,
      );
      if (job.status === 'failed') throw new Error(job.detail);
      if (job.status === 'complete') {
        await sync();
        setReport(job.report);
        setSuite(job.report.rules.suite_id);
        setLeft('');
        setRight('');
        return;
      }
    }
  }
  async function compare(form: FormData) {
    setReport(undefined);
    setApproved(false);
    const options = Object.fromEntries(
      [...form.entries()].filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)]),
    );
    setReport(
      await api<Report>('releases/compare', {
        suite_id: suite,
        baseline: left || versions[0],
        candidate: right || versions[1],
        ...options,
      }),
    );
  }
  function choose(t: string) {
    setTab(t);
    setReport(undefined);
    setError('');
  }
  return (
    <section className="audit">
      <div className="audit-row">
        <div>
          <h1>Release gate</h1>
          <p>Compare the same customer requests under the same policy.</p>
        </div>
        <div className="audit-actions">
          {['run', 'compare'].map((t) => (
            <button
              key={t}
              className={tab === t ? 'primary' : ''}
              disabled={!!busy}
              onClick={() => choose(t)}
            >
              {t === 'run' ? 'Run regression tests' : 'Compare saved runs'}
            </button>
          ))}
        </div>
      </div>
      {tab === 'run' ? (
        <article className="audit-split">
          <div className="audit-stack">
            <h2>Chatbot tests · {selected.length} selected</h2>
            <p>
              Select each question once. Both versions run automatically. Choose up to 20 simulated conversations. Each version gets a separate copy of the original
              orders and chat history. v1 returns policy excerpts. v2 cites sources, checks action
              confirmations and handles supported lookups locally. A proposed or active rule
              requires model review.
            </p>
            {!sources.length ? (
              <a href="/sandbox">Create a sandbox conversation →</a>
            ) : (
              <>
                <button
                  className="self-start"
                  disabled={!!busy}
                  onClick={() =>
                    setSelected(selected.length ? [] : sources.slice(0, 20).map((t) => t.id))
                  }
                >
                  {selected.length
                    ? 'Clear selection'
                    : 'Select latest ' + Math.min(20, sources.length)}
                </button>
                <div className="max-h-60 overflow-auto">
                  {sources.map((t) => (
                    <label key={t.id} className="audit-choice">
                      <input
                        type="checkbox"
                        disabled={!!busy || (!selected.includes(t.id) && selected.length >= 20)}
                        checked={selected.includes(t.id)}
                        onChange={(e) =>
                          setSelected(
                            e.target.checked
                              ? [...selected, t.id]
                              : selected.filter((id) => id !== t.id),
                          )
                        }
                      />
                      {t.steps.find(step => step.type === 'user_message')?.content || t.title} · {t.agent_version} · {t.created_at}
                    </label>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="audit-stack">
            <h2>Candidate guardrail</h2>
            <textarea
              aria-label="Proposed guardrail"
              maxLength={600}
              rows={3}
              disabled={!!busy}
              value={rule}
              onChange={(e) => setRule(e.target.value)}
              placeholder="Optional rule to test on v2.0"
            />
            <p>
              Uses the current policy and Gemini. Approval requires at least five pairs and every
              candidate case solved.
            </p>
            <button
              className="primary self-start"
              disabled={!selected.length || !!busy}
              onClick={() => perform(run, 'Running both versions…')}
            >
              <Play size={15} />
              Run {selected.length * 2} agent turns
            </button>
          </div>
        </article>
      ) : (
        <form
          onChange={() => setReport(undefined)}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            void perform(() => compare(data), 'Comparing cases…');
          }}
        >
          <article className="audit-stack">
            {!suites.length ? (
              <p>
                Import a dataset with suite_id, case_id and agent_version or run a regression suite.
              </p>
            ) : (
              <>
                <div className="audit-grid">
                  <label>
                    Suite
                    <select
                      value={suite}
                      onChange={(e) => {
                        setSuite(e.target.value);
                        setLeft('');
                        setRight('');
                      }}
                    >
                      {suites.map((id) => (
                        <option key={id} value={id}>{id} · {traces.find(t => t.suite_id === id)?.title.slice(0, 64)}</option>
                      ))}
                    </select>
                  </label>
                  {['Baseline', 'Candidate'].map((name, i) => (
                    <label key={name}>
                      {name}
                      <select
                        value={(i ? right : left) || versions[i] || ''}
                        onChange={(e) => (i ? setRight : setLeft)(e.target.value)}
                      >
                        {versions.map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                <details>
                  <summary>Decision criteria</summary>
                  <div className="audit-body audit-grid">
                    <label>
                      Minimum pairs
                      <input type="number" min="1" defaultValue="5" name="min_pairs" required />
                    </label>
                    <label>
                      Minimum resolution (0–1)
                      <input
                        type="number"
                        min="0"
                        max="1"
                        step="0.01"
                        defaultValue="0.9"
                        name="min_resolution_rate"
                        required
                      />
                    </label>
                    <label>
                      Mean latency limit (ms)
                      <input
                        type="number"
                        min="0"
                        placeholder="Optional"
                        name="max_mean_latency_ms"
                      />
                    </label>
                    <label>
                      Mean cost limit (USD)
                      <input
                        type="number"
                        min="0"
                        step="any"
                        placeholder="Optional"
                        name="max_mean_cost_usd"
                      />
                    </label>
                  </div>
                </details>
                {versions.length < 2 && <p>Add another version to this suite to compare it.</p>}
                <button
                  className="primary self-start"
                  disabled={versions.length < 2 || !!busy}
                  type="submit"
                >
                  <GitCompareArrows size={17} />
                  Compare versions
                </button>
              </>
            )}
          </article>
        </form>
      )}
      {busy && <p role="status">{busy}</p>}
      {error && <p role="alert">{error}</p>}
      {report && (
        <article className="audit-stack">
          <div className="audit-row">
            <h2>
              <span className="audit-tag" data-status={report.decision}>
                {report.decision}
              </span>{' '}
              {report.matched_pairs} matched {report.matched_pairs === 1 ? 'pair' : 'pairs'}
            </h2>
            <small>{report.rules.suite_id}</small>
          </div>
          {[...report.blockers, ...report.evidence_gaps].map((s) => (
            <p key={s}>{s}</p>
          ))}
          {report.decision === 'SHIP' && (
            <p>The recorded cases meet the selected criteria. No changes have been deployed.</p>
          )}
          <div className="audit-grid">
            <div>
              <small>
                Confirmed solved · {report.rules.baseline} → {report.rules.candidate}
              </small>
              <strong>
                {percent(report.baseline_resolution_rate)} →{' '}
                {percent(report.candidate_resolution_rate)}
              </strong>
              <p>
                {delta(report.resolution_delta_percentage_points, ' pp')} · Uncertain cases ·{' '}
                {report.baseline_counts.uncertain ?? 0} → {report.candidate_counts.uncertain ?? 0}
              </p>
            </div>
            <div>
              <small>Mean latency · {report.latency_ms.pairs} pairs</small>
              <strong>
                {report.latency_ms.pairs
                  ? duration(report.latency_ms.baseline_mean) +
                    ' → ' +
                    duration(report.latency_ms.candidate_mean)
                  : 'No paired data'}
              </strong>
              {report.latency_ms.pairs > 0 && (
                <p>{delta(report.latency_ms.change_percent)} vs baseline</p>
              )}
            </div>
            <div>
              <small>Mean cost · {report.cost_usd.pairs} pairs</small>
              <strong>
                {report.cost_usd.pairs
                  ? money(report.cost_usd.baseline_mean) +
                    ' → ' +
                    money(report.cost_usd.candidate_mean)
                  : 'No paired data'}
              </strong>
              {report.cost_usd.pairs > 0 && (
                <p>{delta(report.cost_usd.change_percent)} vs baseline</p>
              )}
            </div>
          </div>
          <div className="audit-grid">
            <div>
              <small>Regression rate</small>
              <strong>{percent(report.regression_rate)}</strong>
              <p>
                {report.cases.filter((c) => c.change === 'regressed').length} of{' '}
                {report.matched_pairs} pairs regressed
              </p>
            </div>
            <div>
              <small>Improvement rate</small>
              <strong>{percent(report.improvement_rate)}</strong>
              <p>
                {report.cases.filter((c) => c.change === 'improved').length} of{' '}
                {report.matched_pairs} pairs improved
              </p>
            </div>
            <div>
              <small>Other matched cases</small>
              <strong>
                {report.cases.filter((c) => c.change === 'unchanged').length} unchanged
              </strong>
              <p>
                {report.cases.filter((c) => c.change === 'uncertain').length} uncertain comparisons
              </p>
            </div>
          </div>
          <p>
            Rates use all matched pairs. Solved change is in percentage points (pp). Agent latency
            excludes evaluation. Different wording alone does not count as an improvement.
          </p>
          {report.citation_pairs > 0 && (
            <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
              <small>Replies with a verified citation · {report.rules.baseline} → {report.rules.candidate}</small>
              <h2>{percent(report.baseline_cited / report.citation_pairs)} → {percent(report.candidate_cited / report.citation_pairs)}</h2>
              <p>{report.baseline_cited} → {report.candidate_cited} of {report.citation_pairs} pairs with grounding reports.
                A verified citation links a claim to a recorded passage. This measure does not decide the release.</p>
            </div>
          )}
          {report.cases.map((c) => {
            const a = byId.get(c.baseline_id),
              b = byId.get(c.candidate_id);
            const question = (a ?? b)?.steps
              .filter((s) => s.type === 'user_message')
              .at(-1)?.content;
            const before = a?.evaluation.metrics.latency_ms,
              after = b?.evaluation.metrics.latency_ms;
            return (
              <section key={c.case_id} className="border-t border-stone-200 py-4 space-y-3">
                <div className="audit-row">
                  <div className="break-words">
                    <span className="audit-tag" data-status={c.change}>
                      {c.change}
                    </span>{' '}
                    {question || byId.get(c.case_id)?.title || c.case_id}
                  </div>
                  {!!before && after != null && (
                    <small>Latency {delta(((after - before) * 100) / before)}</small>
                  )}
                </div>
                {c.new_failures.length > 0 && (
                  <p>New failures · {label(c.new_failures.join(', '))}</p>
                )}
                {c.fixed_failures.length > 0 && <p>Fixed · {label(c.fixed_failures.join(', '))}</p>}
                <div className="grid md:grid-cols-2 gap-3">
                  <Answer
                    trace={a}
                    version={report.rules.baseline}
                    verdict={c.baseline_verdict}
                    inspect={inspect}
                    id={c.baseline_id}
                  />
                  <Answer
                    trace={b}
                    version={report.rules.candidate}
                    verdict={c.candidate_verdict}
                    inspect={inspect}
                    id={c.candidate_id}
                  />
                </div>
              </section>
            );
          })}
          {report.excluded.map((c) => (
            <p key={c.case_id}>
              Excluded {c.case_id} · {c.reason}
            </p>
          ))}
          {tested && (
            <div className="audit-stack">
              <h2>Tested rule</h2>
              <p>{tested}</p>
              {active.includes(tested) || approved ? (
                <b>Active on v2.0</b>
              ) : (
                <button
                  className="primary self-start"
                  disabled={
                    !!busy ||
                    report.decision !== 'SHIP' ||
                    report.matched_pairs < 5 ||
                    report.cases.some((c) => c.candidate_verdict !== 'solved')
                  }
                  onClick={() =>
                    perform(async () => {
                      await api('guardrails/approve', {
                        suite_id: report.rules.suite_id,
                        proposed_rule: tested,
                      });
                      setApproved(true);
                      await sync();
                    }, 'Activating…')
                  }
                >
                  Approve and activate on v2.0
                </button>
              )}
            </div>
          )}
        </article>
      )}
      <details>
        <summary>Saved checks for available cases · {tests.length}</summary>
        <div className="audit-body">
          {tests.map((t) => (
            <div className="audit-row py-2" key={t.id}>
              <span>{t.title} · {t.rule_checked}</span>
              <b>
                v1 {t.status_v1} · v2 {t.status_v2}
              </b>
            </div>
          ))}
        </div>
      </details>
      <details>
        <summary>Active guardrails · {active.length}</summary>
        <div className="audit-body">
          {active.map((g) => (
            <p key={g}>{g}</p>
          ))}
        </div>
      </details>
    </section>
  );
}
