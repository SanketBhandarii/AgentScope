'use client';
import { useEffect, useState } from 'react';
import {
  Search,
  Plus,
  CheckCheck,
  Play,
  FlaskConical,
  Save,
  Workflow,
  History,
  ArrowLeft,
  Archive,
  Copy,
  Trash2,
  PanelLeft,
  PanelRight,
  ChevronRight,
  Loader2,
  FolderOpen,
  Pencil,
  X,
} from 'lucide-react';
import { message, label } from '../auditApi';
import { Canvas, Glyph } from './Canvas';
import { Inspector } from './Inspector';
import {
  catalog,
  kinds,
  client,
  starter,
  step,
  connectionError,
  stamp,
  type Kind,
  type Step,
  type Wire,
  type Graph,
  type Definition,
  type Run,
} from './model';

export function Workspace({
  history,
  versions,
  inspect,
  dirtyChange,
  upload,
}: {
  history: boolean;
  versions: string[];
  inspect: (id: string) => void;
  upload: () => void;
  dirtyChange: (v: boolean) => void;
}) {
  const [defs, setDefs] = useState<Definition[]>([]),
    [runs, setRuns] = useState<Run[]>([]);
  const [view, setView] = useState(history ? 'runs' : 'edit'),
    [loading, setLoading] = useState(true);
  const [def, setDef] = useState<Definition>(),
    [graph, setGraph] = useState<Graph>(starter);
  const [selected, select] = useState('load'),
    [query, setQuery] = useState(''),
    [filter, setFilter] = useState('');
  const [run, setRun] = useState<Run>(),
    [busy, setBusy] = useState(''),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [library, showLibrary] = useState(true),
    [panel, showPanel] = useState(true);
  const [retry, reload] = useState(0);
  const snapshot = view === 'snapshot',
    locked = !!busy || snapshot || graph.archived;
  const dirty = !snapshot && graph !== (def?.graph ?? starter);
  const current = graph.nodes.find((n) => n.id === selected);
  useEffect(() => {
    dirtyChange(dirty);
    const before = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener('beforeunload', before);
    return () => {
      dirtyChange(false);
      window.removeEventListener('beforeunload', before);
    };
  }, [dirty, dirtyChange]);
  useEffect(() => {
    let alive = true;
    Promise.all([client.list(), client.history()])
      .then(([items, logs]) => {
        if (!alive) return;
        setDefs(items);
        setRuns(logs);
        const first = items.find((d) => !d.graph.archived);
        if (first) {
          setDef(first);
          setGraph(first.graph);
          select(
            first.graph.nodes.find((n) => n.kind === 'load')?.id || first.graph.nodes[0]?.id || '',
          );
        }
      })
      .catch((e) => {
        if (alive) setError(message(e));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [retry]);
  const clear = () => {
    setError('');
    setNotice('');
    setErrors({});
  };
  function change(g: Graph) {
    if (locked) return;
    setGraph(g);
    clear();
    setRun(undefined);
  }
  function choose(id: string) {
    select(id);
    showPanel(true);
  }
  function move(next: string) {
    if (dirty && !confirm('Leave this workflow and discard unsaved edits?')) return false;
    clear();
    setQuery('');
    setFilter('');
    setView(next);
    setGraph(starter);
    setDef(undefined);
    setRun(undefined);
    return true;
  }
  function open(d?: Definition, copy = false) {
    if (!move('edit')) return;
    const g = d
      ? copy
        ? { ...d.graph, name: d.graph.name.slice(0, 80) + ' copy', archived: false }
        : d.graph
      : { ...starter, name: 'New workflow' };
    setDef(copy ? undefined : d);
    setGraph(g);
    choose(g.nodes.find((n) => n.kind === 'load')?.id || g.nodes[0]?.id || '');
    showLibrary(true);
  }
  async function task(name: string, fn: () => Promise<void>) {
    clear();
    setBusy(name);
    try {
      await fn();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy('');
    }
  }
  async function save() {
    if (!graph.name.trim()) throw Error('Enter a workflow name.');
    if (def && !dirty) return def;
    const d = await client.save(graph, def);
    setDef(d);
    setGraph(d.graph);
    setDefs((prev) => [d, ...prev.filter((x) => x.id !== d.id)]);
    return d;
  }
  async function validate() {
    const { errors: issues } = await client.validate(graph);
    setErrors(issues);
    const first = Object.keys(issues)[0];
    if (first) {
      if (first !== 'graph') choose(first);
      const index = graph.nodes.findIndex((n) => n.id === first);
      throw Error(index < 0 ? issues[first] :
        'Step ' + (index + 1) + ' · ' + catalog[graph.nodes[index].kind][1] + ' — ' + issues[first]);
    }
  }
  async function execute(test: boolean) {
    await validate();
    const d = await save();
    setRun(undefined);
    const result = await client.run(d, test);
    setRuns((r) => [result, ...r]);
    setRun(result);
    const issue = result.steps.find((t) => t.status === 'failed') || result.steps.find((t) => t.message);
    choose(issue?.id || result.steps.at(-1)?.id || '');
  }
  function add(kind: Kind, clone?: Step) {
    const summary = graph.nodes.find((n) => n.kind === 'summary');
    if (kind === 'summary' && summary) {
      choose(summary.id);
      setNotice('Selected the existing summary. Connect more inputs in the inspector.');
      return;
    }
    const id = crypto.randomUUID();
    const preferred = clone || current;
    const prev = kind === 'load' ? graph.nodes.find((n) => n.kind === 'manual')
      : kind === 'manual' ? undefined
      : preferred && !['summary', 'manual'].includes(preferred.kind) ? preferred
      : graph.nodes.find((n) => n.kind === 'load');
    const n = { ...(clone || step(kind, 0, 0)), id, x: prev?.x || 0, y: prev ? prev.y + 145 : 0 };
    while (graph.nodes.some((p) => Math.abs(p.x - n.x) < 250 && Math.abs(p.y - n.y) < 105))
      n.x += 275;
    const g = { ...graph, nodes: [...graph.nodes, n] };
    if (prev) {
      const link = { source: prev.id, target: id };
      if (!connectionError(g, link)) {
        const downstream = graph.edges.filter((e) => e.source === prev.id);
        if (kind === 'filter' && downstream.length) {
          g.edges = [...graph.edges.filter((e) => e.source !== prev.id), link,
            ...downstream.map((e) => ({ source: id, target: e.target }))];
        } else {
          g.edges = [...graph.edges, link];
          if (summary && kind !== 'summary') g.edges.push({ source: id, target: summary.id });
        }
      }
    }
    change(g);
    choose(id);
  }
  function connect(w: Wire) {
    const problem = connectionError(graph, w);
    if (problem) {
      setError(problem);
      return;
    }
    change({ ...graph, edges: [...graph.edges, w] });
  }
  function remove() {
    if (!confirm('Remove this step and its connections?')) return;
    change({
      ...graph,
      nodes: graph.nodes.filter((n) => n.id !== selected),
      edges: graph.edges.filter((e) => e.source !== selected && e.target !== selected),
    });
    select(graph.nodes.find((n) => n.id !== selected)?.id || '');
  }
  const feedback =
    error || notice ? (
      <div role={error ? 'alert' : 'status'} className={'wf-flash ' + (error ? 'bad' : '')}>
        {error || notice}
        <button
          aria-label="Dismiss"
          onClick={() => {
            setError('');
            setNotice('');
          }}
        >
          <X size={15} />
        </button>
      </div>
    ) : null;
  if (loading)
    return (
      <div className="wf-page">
        <div className="wf-skeleton">Loading workflows…</div>
      </div>
    );
  if (error && !defs.length && !runs.length && error.includes('Backend unavailable'))
    return (
      <div className="wf-page">
        {error}
        <button
          className="wf-btn"
          onClick={() => {
            clear();
            setLoading(true);
            reload(retry + 1);
          }}
        >
          Retry
        </button>
      </div>
    );
  const q = query.toLowerCase();
  if (view === 'library' || view === 'runs') {
    const logs = runs.filter(
      (r) =>
        (r.graph.name + ' ' + r.id + ' ' + r.mode + ' ' + stamp(r.started))
          .toLowerCase()
          .includes(q) &&
        (!filter || r.status === filter),
    );
    const items = defs.filter((d) =>
      (d.graph.name + ' ' + d.graph.description).toLowerCase().includes(q),
    );
    return (
      <section className="wf-page">
        {feedback}
        <div className="wf-row">
          <div>
            <h1>{view === 'runs' ? 'Run history' : 'Workflow library'}</h1>
            <p>
              {view === 'runs'
                ? 'Inspect the latest 100 executions and their saved graphs.'
                : 'Manage saved workflows or start with a reliability check.'}
            </p>
          </div>
          <button className="wf-btn primary" onClick={() => open()}>
            <Plus />
            Create workflow
          </button>
        </div>
        <div className="wf-row">
          <input
            aria-label="Search list"
            placeholder="Search name or run ID"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {view === 'runs' ? (
            <select aria-label="Status" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">All statuses</option>
              {['completed', 'warning', 'failed'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          ) : (
            <button className="wf-btn" onClick={() => move('runs')}>
              <History />
              Run history
            </button>
          )}
        </div>
        {view === 'library' ? (
          <>
            <div className="wf-box wf-row">
              <div>
                <small>Starter template</small>
                <h2>Interaction reliability</h2>
                <p>{starter.description}</p>
              </div>
              <button className="wf-btn" onClick={() => open()}>
                Use template <ChevronRight />
              </button>
            </div>
            {!items.length && <p>No matching saved workflows. Create a workflow to get started.</p>}
            {items.map((d) => {
              const last = runs.find((r) => r.workflow_id === d.id);
              return (
                <article className="wf-box" key={d.id}>
                  <div className="wf-row">
                    <h2>{d.graph.name}</h2>
                    <small>
                      {d.graph.archived ? 'Archived' : 'Manual'} · v{d.revision} ·{' '}
                      {d.graph.nodes.length} steps
                    </small>
                  </div>
                  <p>{d.graph.description}</p>
                  <div className="wf-row">
                    <p>{last ? last.status + ' · ' + stamp(last.started) : 'No recent runs'}</p>
                    <div className="wf-actions">
                      <button className="wf-btn" disabled={!!busy} onClick={() => open(d)}>
                        Open
                      </button>
                      <button
                        className="wf-btn"
                        aria-label="Duplicate workflow"
                        title="Duplicate"
                        onClick={() => open(d, true)}
                      >
                        <Copy />
                      </button>
                      <button
                        className="wf-btn"
                        disabled={!!busy}
                        title={d.graph.archived ? 'Restore' : 'Archive'}
                        aria-label={d.graph.archived ? 'Restore' : 'Archive'}
                        onClick={() =>
                          task('Saving', async () => {
                            const fresh = await client.save(
                              { ...d.graph, archived: !d.graph.archived },
                              d,
                            );
                            setDefs(defs.map((x) => (x.id === fresh.id ? fresh : x)));
                          })
                        }
                      >
                        <Archive />
                        {d.graph.archived ? 'Restore' : ''}
                      </button>
                      <button
                        className="wf-btn danger"
                        aria-label="Delete workflow"
                        title="Delete"
                        disabled={!!busy}
                        onClick={() => {
                          if (confirm('Delete ' + d.graph.name + '? Saved runs remain available.'))
                            void task('Deleting', async () => {
                              await client.remove(d);
                              setDefs(defs.filter((x) => x.id !== d.id));
                            });
                        }}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </>
        ) : (
          <div className="wf-table">
            <table>
              <thead>
                <tr>
                  {[
                    'Workflow',
                    'Run ID',
                    'Trigger',
                    'Status',
                    'Started',
                    'Duration',
                    'Records',
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {logs.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <button
                        onClick={() => {
                          move('snapshot');
                          setRun(r);
                          setGraph(r.graph);
                          choose(r.steps[0].id);
                        }}
                      >
                        {r.graph.name} · v{r.revision}
                      </button>
                    </td>
                    <td>{r.id.slice(0, 10)}</td>
                    <td>{r.mode}</td>
                    <td>
                      <span className="wf-state" data-state={r.status}>
                        <i />
                        {r.status}
                      </span>
                    </td>
                    <td>{stamp(r.started)}</td>
                    <td>{r.ms} ms</td>
                    <td>{r.processed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!logs.length && <p>No matching runs. Run a saved workflow to see its steps here.</p>}
          </div>
        )}
      </section>
    );
  }
  const selectedNode = current;
  return (
    <div
      className={
        'wf-builder ' + (panel && current ? 'has-inspector ' : '') + (library ? 'has-library' : '')
      }
    >
      <div className="wf-toolbar">
        <div className="wf-heading">
          <button
            title={snapshot ? 'Back to runs' : 'Workflow library'}
            aria-label={snapshot ? 'Back to runs' : 'Workflow library'}
            onClick={() => move(snapshot ? 'runs' : 'library')}
            disabled={!!busy}
          >
            {snapshot ? <ArrowLeft /> : <FolderOpen />}
          </button>
          <div>
            <div className="wf-title">
              <input
                aria-label="Workflow name"
                disabled={locked}
                maxLength={90}
                value={graph.name}
                onChange={(e) => change({ ...graph, name: e.target.value })}
              />
              {!locked && <Pencil size={12} />}
            </div>
            <small>
              {snapshot
                ? 'Run ' + run?.id.slice(0, 10)
                : graph.archived
                  ? 'Archived'
                  : dirty
                    ? 'Unsaved changes'
                    : def
                      ? 'Saved · Version ' + def.revision
                      : 'Starter template'}{' '}
              · {graph.nodes.length} steps
            </small>
          </div>
        </div>
        <div className="wf-actions">
          <button
            className="wf-btn"
            title="Show or hide steps"
            aria-label="Toggle steps"
            onClick={() => showLibrary(!library)}
          >
            <PanelLeft />
          </button>
          <button
            className="wf-btn"
            title="Show or hide inspector"
            aria-label="Toggle inspector"
            onClick={() => {
              if (!current && graph.nodes.length) choose(graph.nodes[0].id);
              else showPanel(!panel);
            }}
          >
            <PanelRight />
          </button>
          {!snapshot && !graph.archived && (
            <>
              <button
                className="wf-btn"
                disabled={locked}
                onClick={() =>
                  task('Validating', async () => {
                    await validate();
                    setNotice('Valid workflow. All paths reach a summary.');
                  })
                }
              >
                <CheckCheck />
                Validate
              </button>
              <button
                className="wf-btn"
                disabled={locked}
                onClick={() =>
                  task('Saving', async () => {
                    await save();
                    setNotice('Workflow saved.');
                  })
                }
              >
                <Save />
                Save
              </button>
              <button
                className="wf-btn"
                disabled={locked}
                onClick={() => task('Testing', () => execute(true))}
              >
                <FlaskConical />
                Test run
              </button>
              <button
                className="wf-btn primary"
                disabled={locked}
                onClick={() => task('Running', () => execute(false))}
              >
                {busy ? <Loader2 className="animate-spin" /> : <Play fill="currentColor" />}
                {busy || 'Run workflow'}
              </button>
            </>
          )}
        </div>
      </div>
      {feedback}
      {run && (
        <div className="wf-result">
          <span className="wf-state" data-state={run.status}>
            <i />
            {run.mode} · {run.status}
          </span>
          {run.graph.nodes.some((n) => n.kind === 'load' && n.source === 'sandbox') &&
            <b>Simulated chatbot data</b>}
          {run.processed} processed · {run.ms} ms ·{' '}
          {run.steps.filter((s) => ['completed', 'warning'].includes(s.status)).length}/
          {run.steps.length} steps complete
          {Object.entries(run.verdicts).map(([v, n]) => (
            <b key={v}>
              {n} {label(v)}
            </b>
          ))}
          {run.steps.some((t) => t.message) && (
            <span>{run.steps.find((t) => t.message)?.message}
              {!snapshot && run.graph.nodes.some((n) => n.kind === 'load' && n.source !== 'sandbox') &&
                <button className="wf-btn" onClick={upload}>Import data</button>}
            </span>
          )}
          <button onClick={() => move('runs')}>Run history ↗</button>
        </div>
      )}
      <div className="wf-stage">
        {library && (
          <aside className="wf-library wf-pane">
            <div className="wf-row">
              <h2>{snapshot ? 'Execution steps' : 'Step library'}</h2>
              <button aria-label="Close library" onClick={() => showLibrary(false)}>
                <X size={15} />
              </button>
            </div>
            {snapshot ? (
              run?.steps.map((s) => (
                <button className="wf-tool" key={s.id} onClick={() => choose(s.id)}>
                  {catalog[graph.nodes.find((n) => n.id === s.id)!.kind][1]} · {s.status}
                </button>
              ))
            ) : (
              <>
                <div className="wf-search">
                  <Search size={15} />
                  <input
                    placeholder="Search steps"
                    aria-label="Search steps"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                {['Trigger', 'Input', 'Analysis', 'Logic', 'Output'].map((group) => {
                  const entries = kinds.filter(
                    (k) =>
                      catalog[k][3] === group &&
                      catalog[k].slice(1).join(' ').toLowerCase().includes(q),
                  );
                  return entries.length ? (
                    <div key={group}>
                      <h5>{group}</h5>
                      {entries.map((k) => (
                        <button
                          className="wf-tool"
                          title={catalog[k][2]}
                          key={k}
                          disabled={
                            locked || (k === 'manual' && graph.nodes.some((n) => n.kind === k))
                          }
                          onClick={() => add(k)}
                        >
                          <Glyph kind={k} />
                          {catalog[k][1]}
                          {k === 'summary' && graph.nodes.some((n) => n.kind === k)
                            ? <ChevronRight size={14} /> : <Plus size={14} />}
                        </button>
                      ))}
                    </div>
                  ) : null;
                })}
                {!kinds.some((k) => catalog[k].slice(1).join(' ').toLowerCase().includes(q)) && (
                  <p>No matching steps</p>
                )}
                <button className="wf-btn" onClick={() => move('library')} disabled={!!busy}>
                  <Workflow />
                  My workflows
                </button>
              </>
            )}
          </aside>
        )}
        <Canvas
          graph={graph}
          selected={selected}
          select={choose}
          change={change}
          connect={connect}
          errors={errors}
          run={run}
          locked={locked}
          busy={busy === 'Running' || busy === 'Testing'}
        />
        <div className="wf-mobile">
          {graph.nodes.map((n) => (
            <button className="wf-tool" key={n.id} onClick={() => choose(n.id)}>
              <Glyph kind={n.kind} />
              {catalog[n.kind][1]} · {run?.steps.find((x) => x.id === n.id)?.status || 'Inspect'}
            </button>
          ))}
        </div>
        {panel && selectedNode && (
          <Inspector
            graph={graph}
            item={selectedNode}
            run={run}
            errors={errors}
            locked={locked}
            versions={versions}
            select={choose}
            inspect={inspect}
            update={(patch: Partial<Step>) =>
              change({
                ...graph,
                nodes: graph.nodes.map((n) => (n.id === selected ? { ...n, ...patch } : n)),
              })
            }
            add={() => add(selectedNode.kind, selectedNode)}
            remove={remove}
            connect={connect}
            disconnect={(edge) =>
              change({ ...graph, edges: graph.edges.filter((e) => e !== edge) })
            }
            close={() => showPanel(false)}
          />
        )}
      </div>
    </div>
  );
}
