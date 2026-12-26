import { Copy, Trash2, X, ArrowUpRight, Cable, SlidersHorizontal } from 'lucide-react';
import { connectionError, catalog, stamp, type Graph, type Step, type Run, type Wire } from './model';
import { Glyph } from './Canvas';
import { label } from '../auditApi';

export function Inspector({
  graph,
  item,
  run,
  errors,
  locked,
  update,
  add,
  remove,
  connect,
  disconnect,
  inspect,
  close,
  select,
  versions,
}: {
  graph: Graph;
  item: Step;
  run?: Run;
  errors: Record<string, string>;
  locked: boolean;
  update: (fields: Partial<Step>) => void;
  add: () => void;
  remove: () => void;
  connect: (w: Wire) => void;
  disconnect: (w: Wire) => void;
  inspect: (id: string) => void;
  close: () => void;
  select: (id: string) => void;
  versions: string[];
}) {
  const [, name, desc] = catalog[item.kind];
  const result = run?.steps.find((s) => s.id === item.id);
  const index = graph.nodes.findIndex((n) => n.id === item.id);
  const stepTitle = (id: string) => {
    const i = graph.nodes.findIndex((n) => n.id === id);
    return i + 1 + '. ' + catalog[graph.nodes[i].kind][1];
  };
  const inputs = graph.nodes.filter((n) => !connectionError(graph, { source: n.id, target: item.id }));
  const outputs = graph.nodes.filter((n) => !connectionError(graph, { source: item.id, target: n.id }));
  return (
    <aside className="wf-inspector wf-pane">
      <div className="wf-row">
        <h2>Step inspector</h2>
        <button aria-label="Close inspector" onClick={close}>
          <X size={17} />
        </button>
      </div>
      <div className="wf-ident">
        <Glyph kind={item.kind} />
        <div>
          <small>
            STEP {index + 1} · {catalog[item.kind][3]}
          </small>
          <h3>{name}</h3>
        </div>
      </div>
      <p>
        {desc}.{' '}
        {item.kind === 'summary'
          ? 'Records arriving on multiple paths are counted once.'
          : item.kind === 'load'
            ? 'Newest interactions are loaded first.'
            : item.kind === 'manual'
              ? 'Start a test or run from the toolbar.'
              : 'The matching records continue downstream.'}
      </p>
      {errors[item.id] && (
        <p role="alert" className="wf-error">
          {errors[item.id]}
        </p>
      )}
      {result && (
        <div className="wf-section">
          <h4>
            Execution{' '}
            <span className="wf-state" data-state={result.status}>
              <i />
              {result.status}
            </span>
          </h4>
          <p>
            {stamp(result.started)} {result.ms != null && ' · ' + result.ms + ' ms'}
          </p>
          {result.message && <p>{result.message}</p>}
          {result.error && <p className="wf-error">{result.error}</p>}
          <details open>
            <summary>Output · {result.trace_ids.length} records</summary>
            <pre>{JSON.stringify(result.output, null, 2)}</pre>
          </details>
          {!!result.trace_ids.length && (
            <details>
              <summary>Inspect traces</summary>
              {result.trace_ids.map((id) => (
                <button className="wf-link" key={id} onClick={() => inspect(id)}>
                  {id.slice(0, 14)} <ArrowUpRight size={13} />
                </button>
              ))}
            </details>
          )}
          <details>
            <summary>Step log</summary>
            <pre>{JSON.stringify(result, null, 2)}</pre>
          </details>
        </div>
      )}
      <fieldset disabled={locked}>
        {['load', 'filter', 'quality'].includes(item.kind) && (
          <div className="wf-section">
            <h4>
              <SlidersHorizontal size={15} /> Configuration
            </h4>
            {item.kind === 'load' && (
              <>
                <label>
                  Interaction source
                  <select value={item.source === 'all' && !locked ? 'external' : item.source}
                    onChange={(e) => update({ source: e.target.value })}>
                    <option value="external">Imports + webhooks</option>
                    <option value="audit">Imported records</option>
                    <option value="webhook">Webhook</option>
                    <option value="sandbox">Chatbot tests (simulated)</option>
                    {item.source === 'all' && locked && <option value="all" disabled>Saved source (see log)</option>}
                    {!['external','all','audit','webhook','sandbox'].includes(item.source) &&
                      <option value={item.source} disabled>{label(item.source)} · legacy</option>}
                  </select>
                </label>
                <label>
                  Agent version
                  <select value={item.agent} onChange={(e) => update({ agent: e.target.value })}>
                    <option value="">All versions</option>
                    {[...new Set([...versions, item.agent])].filter(Boolean).map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Record limit
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={item.limit || ''}
                    onChange={(e) => update({ limit: Number(e.target.value) })}
                  />
                </label>
                <p>{item.source === 'sandbox' ? 'Simulated actions only. No real bookings or payments.' : 'Use your own records. Built-in demo and simulator traces are excluded.'}</p>
                <p>Up to 100 records per load. Test runs use one record.</p>
              </>
            )}
            {item.kind === 'filter' && (
              <label>
                Keep verdict
                <select
                  value={item.verdict || ''}
                  onChange={(e) => update({ verdict: e.target.value || null })}
                >
                  <option value="">Choose a verdict</option>
                  {['solved', 'failed', 'uncertain', 'fake_success'].map((v) => (
                    <option value={v} key={v}>
                      {label(v)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {item.kind === 'quality' && (
              <label>
                Quality dimension
                <select
                  value={item.dimension}
                  onChange={(e) => update({ dimension: e.target.value })}
                >
                  {[
                    'all',
                    'answer_accuracy',
                    'task_completion',
                    'role_consistency',
                    'communication',
                  ].map((v) => (
                    <option value={v} key={v}>
                      {label(v)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
      </fieldset>
      <div className="wf-section">
        <h4>
          <Cable size={16} /> Connections
        </h4>
        {graph.edges
          .filter((e) => [e.source, e.target].includes(item.id))
          .map((e) => {
            const input = e.target === item.id;
            const id = input ? e.source : e.target;
            return (
              <div className="wf-port" key={e.source + '>' + e.target}>
                <button onClick={() => select(id)}>
                  <small>{input ? 'In' : 'Out'}</small>
                  {stepTitle(id)}
                </button>
                {!locked && (
                  <button
                    title="Disconnect"
                    aria-label={'Disconnect ' + stepTitle(id)}
                    onClick={() => disconnect(e)}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            );
          })}
        {!locked && inputs.length > 0 && (
          <select aria-label="Connect input" value=""
            onChange={(e) => connect({ source: e.target.value, target: item.id })}>
            <option value="" disabled>Connect input from…</option>
            {inputs.map((n) => <option key={n.id} value={n.id}>{stepTitle(n.id)}</option>)}
          </select>
        )}
        {!locked && outputs.length > 0 && (
          <select
            aria-label="Connect output"
            value=""
            onChange={(e) => connect({ source: item.id, target: e.target.value })}
          >
            <option value="" disabled>
              Connect output to…
            </option>
            {outputs
              .map((n) => (
                <option key={n.id} value={n.id}>
                  {stepTitle(n.id)}
                </option>
              ))}
          </select>
        )}
      </div>
      {!locked && (
        <div className="wf-section wf-row">
          {item.kind !== 'manual' && item.kind !== 'summary' && (
            <button className="wf-btn" onClick={add}>
              <Copy /> Duplicate
            </button>
          )}
          <button className="wf-btn danger" onClick={remove}>
            <Trash2 /> Remove
          </button>
        </div>
      )}
    </aside>
  );
}
