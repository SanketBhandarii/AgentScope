'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Shell, sources, sourceOf, sourceLabel, type Source, isTab, type Tab } from '@/components/workflows/Shell';

import { DocumentField } from '@/components/DocumentField';
import { IncidentPanel } from '@/components/IncidentPanel';
import { ReleasePanel } from '@/components/ReleasePanel';
import { PolicyImpact } from '@/components/PolicyImpact';
import { PromisePanel } from '@/components/PromisePanel';
import { duration, money, api, message } from '@/components/auditApi';
import '@/components/Audit.css';
import { motion } from 'framer-motion';
import {
  CounterfactualReplayResponse,
  InteractionTrace,
  VerdictStatus,
  WorkspaceContext,
} from '@/types/agentScope';
import { VerdictBadge } from '@/components/VerdictBadge';
import { ClayTraceCanvas } from '@/components/ClayTraceCanvas';
import { RubberStamp } from '@/components/RubberStamp';

import { UploadTraceModal } from '@/components/UploadTraceModal';

import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,

  Check,
  CheckCircle2,
  Copy,
  HelpCircle,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';

const PYTHON_SDK_SNIPPET = `import requests

# Send every customer interaction & tool log to AgentScope
requests.post("http://127.0.0.1:8000/api/ingest", json={
    "customer_name": "Customer",
    "agent_version": "v1.0",
    "customer_message": user_prompt,
    "tool_calls": [
        {"name": "process_refund", "input": {"order_id": "123"}, "output": tool_res, "ok": False}
    ],
    "agent_reply": bot_reply,
    "outcome_record": {
        "resource": "Order #123",
        "expected_state": "REFUNDED",
        "actual_state": "ACTIVE",
        "verified": False
    }
})`;

export default function TracingStudioPage() {
  const [workspace, setWorkspace] = useState<WorkspaceContext | null>(null);
  const [traces, setTraces] = useState<InteractionTrace[]>([]);
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'workflow' | 'io' | 'attributes'>('workflow');
  const [selectedStepId, setSelectedStepId] = useState<string>('');
  const [verdictFilter, setVerdictFilter] = useState<VerdictStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('traces');
  const [chosen, setChosen] = useState<Source>();
  const available = (Object.keys(sources) as Source[]).filter((key) => traces.some(t => sourceOf(t) === key));
  const source = chosen ?? (available.includes('sandbox') ? 'sandbox' : available[0] ?? 'external');
  const rows = useMemo(() => traces.filter(t => sourceOf(t) === source), [traces, source]);
  function switchSource(key: Source) {
    setChosen(key);
    setVerdictFilter('all');
    setSearchQuery('');
  }
  function navigate(key: Tab) {

    setNotice('');
    setProposal('');
    setPendingUploads(0);
    document.querySelector('.as-body > main')?.scrollTo(0, 0);
    setActiveTab(key);
    setInspectedId(null);
    window.history.replaceState(null, '', '/studio?tab=' + key + (chosen ? '&scope=' + chosen : ''));
  }
  const [configured, setConfigured] = useState<boolean>();
  useEffect(() => {
    api<{ gemini_configured: boolean }>('health')
      .then((data) => setConfigured(data.gemini_configured))
      .catch(() => setConfigured(undefined));
  }, []);
  const [proposal, setProposal] = useState('');
  const [notice, setNotice] = useState('');
  function inspect(id: string, step = '') {

    window.history.replaceState(null, '', '/studio?trace=' + encodeURIComponent(id));
    setActiveTab('traces');
    const record = traces.find(t => t.id === id);
    if (record && sourceOf(record) !== source) switchSource(sourceOf(record));
    setInspectedId(id);
    setSelectedStepId(step);
    setDetailTab('workflow');
    document.querySelector('.as-body > main')?.scrollTo(0, 0);
  }
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  const [loadingWorkspace, setLoadingWorkspace] = useState(true);
  const [backendError, setBackendError] = useState(false);
  const [copiedSdk, setCopiedSdk] = useState(false);

  // Counterfactual Time-Travel Replay state
  const [replayingId, setReplayingId] = useState<string | null>(null);
  const [replayProof, setReplayProof] = useState<Record<string, CounterfactualReplayResponse>>({});

  // Dynamic Company Setup Editor
  const [companyName, setCompanyName] = useState('');
  const [scenarioSummary, setScenarioSummary] = useState('');
  const [policyDocs, setPolicyDocs] = useState('');
  const [expectedBehavior, setExpectedBehavior] = useState('');
  const [pendingUploads, setPendingUploads] = useState(0);
  const [configError, setConfigError] = useState('');
  const updatePending = (pending: boolean) =>
    setPendingUploads((n) => Math.max(0, n + (pending ? 1 : -1)));
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSaved, setConfigSaved] = useState(false);

  const workspaceInitialized = useRef(false);
  const syncWorkspace = useCallback(async (isInitial = false) => {
    const fetchOnce = () => fetch('/api/backend/workspace', { cache: 'no-store' });

    try {
      let res = await fetchOnce();
      if (!res.ok && isInitial) {
        await new Promise((r) => setTimeout(r, 450));
        res = await fetchOnce();
      }
      if (!res.ok) throw new Error('Backend error');
      const data: WorkspaceContext = await res.json();
      setWorkspace(data);
      setTraces(data.traces);
      setBackendError(false);

      // A later poll may be the first successful load. Preserve edits on subsequent polls.
      if (!workspaceInitialized.current) {
        workspaceInitialized.current = true;
        setLoadingWorkspace(false);
        setCompanyName(data.company_name);
        setScenarioSummary(data.scenario_summary);
        setPolicyDocs(data.policy_docs);
        setExpectedBehavior(data.expected_behavior);

        const params = new URLSearchParams(window.location.search);
        const queryTrace = params.get('trace');
        const queryTab = params.get('tab');
        const scope = params.get('scope');
        if (scope && Object.hasOwn(sources, scope)) setChosen(scope as Source);
        if (queryTab === 'replays') setChosen('replay');
        if (queryTab === 'guardrails') setActiveTab('compare');
        if (queryTab === 'integrations') setActiveTab('setup');
        if (isTab(queryTab)) setActiveTab(queryTab);
        if (queryTrace && data.traces.some((t) => t.id === queryTrace)) {
          setActiveTab('traces');
          setChosen(sourceOf(data.traces.find(t => t.id === queryTrace)!));
          setInspectedId(queryTrace);
        }
      }
    } catch {
      if (!workspaceInitialized.current) {
        setBackendError(true);
        setLoadingWorkspace(false);
      }
    }
  }, [setBackendError, setCompanyName, setScenarioSummary, setPolicyDocs, setExpectedBehavior, setLoadingWorkspace, setWorkspace, setTraces, setActiveTab, setInspectedId]);

  useEffect(() => {
    const initTimer = setTimeout(() => {
      void syncWorkspace(true);
    }, 0);
    const timer = setInterval(() => {
      void syncWorkspace(false);
    }, 3000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(timer);
    };
  }, [syncWorkspace]);

  const inspectedTrace = useMemo(
    () => (inspectedId ? traces.find((t) => t.id === inspectedId) || null : null),
    [traces, inspectedId],
  );

  const filteredTraces = useMemo(() => {
    return rows.filter((t) => {
      const matchesVerdict = verdictFilter === 'all' || t.evaluation.verdict === verdictFilter;
      const normalize = (text: string) => text.toLowerCase().replace(/(\d)\s*kg\b/g, '$1kg');
      const q = normalize(searchQuery.trim());
      const matchesQuery =
        !q ||
        normalize(t.title).includes(q) ||
        t.steps.some(step => step.type === 'user_message' && normalize(step.content).includes(q)) ||
        t.id.toLowerCase().includes(q) ||
        t.customer_name.toLowerCase().includes(q) ||
        t.evaluation.verdict_reason.toLowerCase().includes(q);
      return matchesVerdict && matchesQuery;
    });
  }, [rows, verdictFilter, searchQuery]);

  async function handleNewTrace(trace: InteractionTrace) {
    setTraces((prev) => [trace, ...prev.filter((t) => t.id !== trace.id)]);

    switchSource(sourceOf(trace));
    window.history.replaceState(null, '', '/studio?trace=' + encodeURIComponent(trace.id));
    setInspectedId(trace.id);
    setDetailTab('workflow');
    setSelectedStepId('');
    setActiveTab('traces');
  }

  async function handleSaveConfig() {
    setConfigError('');
    if (!companyName.trim() || !policyDocs.trim() || policyDocs.length > 50000) {
      setConfigError('Enter a company name and 1–50,000 characters of policy text.');
      return;
    }
    setSavingConfig(true);
    setConfigSaved(false);
    try {
      const res = await fetch('/api/backend/workspace/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company_name: companyName,
          scenario_summary: scenarioSummary,
          policy_docs: policyDocs,
          expected_behavior: expectedBehavior,
        }),
      });
      if (!res.ok) throw new Error('Could not save company setup. Check the backend and retry.');
      {
        const updated: WorkspaceContext = await res.json();
        setWorkspace(updated);
        setCompanyName(updated.company_name);
        setScenarioSummary(updated.scenario_summary);
        setExpectedBehavior(updated.expected_behavior);
        setPolicyDocs(updated.policy_docs);
        setConfigSaved(true);
        setTimeout(() => setConfigSaved(false), 3000);
      }
    } catch (e) {
      setConfigError(message(e));
    } finally {
      setSavingConfig(false);
    }
  }

  const [deleting, setDeleting] = useState(false);
  async function deleteInteraction(trace: InteractionTrace) {
    if (deleting || !window.confirm(
      'Permanently delete this interaction?\n' + trace.title + '\n' + trace.agent_version + ' · ' + trace.id +
      '\nThis removes its transcript, verdict, incident and associated saved check. This cannot be undone.' +
      (trace.suite_id ? ' This version comparison may lose a matched case.' : '')
    )) return;
    setDeleting(true);
    setNotice('');
    try {
      await api('traces/' + encodeURIComponent(trace.id) + '/delete', {});
      setTraces(previous => previous.filter(t => t.id !== trace.id));
      await syncWorkspace(false);
    } catch (err) {
      setNotice(message(err));
    } finally {
      setDeleting(false);
    }
  }
  function deleteButton(trace: InteractionTrace) {
    return <button type="button" disabled={deleting} aria-label={'Delete interaction ' + trace.id}
      className="inline-flex items-center gap-1 rounded-lg border border-red-100 px-2 py-1.5 text-xs text-red-700 hover:bg-red-50 disabled:opacity-50"
      onClick={event => { event.stopPropagation(); void deleteInteraction(trace); }}>
      <Trash2 size={14} /> Delete
    </button>;
  }

  async function handleClearTraces() {
    if (
      !window.confirm('Delete all stored traces, including replay snapshots and release results?')
    )
      return;
    const res = await fetch('/api/backend/traces/clear', { method: 'POST' });
    if (res.ok) {
      const updated: WorkspaceContext = await res.json();
      setWorkspace(updated);
      setTraces(updated.traces);
      setInspectedId(null);
    }
  }

  async function handleCounterfactualReplay(traceId: string) {
    if (replayingId) return;
    setReplayingId(traceId);
    setNotice('');
    try {
      const proof = await api<CounterfactualReplayResponse>(
        'traces/' + traceId + '/counterfactual-replay',
        {},
      );
      setReplayProof((prev) => ({ ...prev, [traceId]: proof }));
      await syncWorkspace(false);
    } catch (e) {
      setNotice(message(e));
    } finally {
      setReplayingId(null);
    }
  }

  function renderStatusIcon(verdict: VerdictStatus) {
    if (verdict === 'solved') {
      return <CheckCircle2 className="w-4 h-4 text-[#15803D]" />;
    }
    if (verdict === 'uncertain') {
      return <HelpCircle className="w-4 h-4 text-[#D97706]" />;
    }
    return <AlertCircle className="w-4 h-4 text-[#DC2626]" />;
  }

  const regressionTests = workspace?.regression_tests || [];
  const activeGuardrails = workspace?.active_guardrails || [];
  const currentProof = inspectedTrace ? replayProof[inspectedTrace.id] : undefined;

  return (
    <Shell
      tab={activeTab}
      workspace={workspace}
      go={navigate}

      upload={() => setIsUploadOpen(true)}

    >
      <main className="flex-1">
        {configured === false && (
          <div className="bg-amber-50 text-amber-950 text-center px-4 py-2 text-xs">
            Local evidence checks are available. Set GEMINI_API_KEY in backend/.env and restart the
            API for live chat, replay and regression runs.
          </div>
        )}
        {notice && (
          <p role="alert" className="p-3 text-center bg-red-50 text-red-800">
            {notice}
          </p>
        )}
        {loadingWorkspace ? (
          <div className="max-w-7xl mx-auto px-6 py-10">
            <div className="rounded-2xl border border-[#E5E3DC] bg-white p-8 flex items-center gap-3 text-sm text-[#5C5A55]">
              <Loader2 className="w-4 h-4 animate-spin text-[#2F54EB]" />
              Loading interactions…
            </div>
          </div>
        ) : backendError ? (
          <div className="max-w-4xl mx-auto px-6 py-12">
            <div className="rounded-xl border border-[#FCA5A5] bg-white p-6 text-sm text-[#B91C1C]">
              FastAPI backend is not reachable on port 8000.
            </div>
          </div>

        ) : activeTab === 'traces' && !inspectedTrace ? (
          /* MASTER VIEW: Clean Single Trace Table (Click any row to open full inspector) */
          <motion.section
            key="trace-list"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="max-w-7xl mx-auto px-6 py-7 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#111111]">
                  Interactions
                </h1>
                <p className="text-sm text-[#5C5A55]">
                  Open a conversation to compare the reply with the recorded outcome.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="text-sm font-medium">Source
                  <select className="ml-3 rounded-lg border border-stone-200 bg-white px-3 py-2" value={source}
                    onChange={e => {
                      switchSource(e.target.value as Source);
                      window.history.replaceState(null, '', '/studio?tab=traces&scope=' + e.target.value);
                    }}>
                    {(Object.keys(sources) as Source[]).filter(k => k === 'external' || k === source || available.includes(k)).map(k =>
                      <option key={k} value={k}>{sources[k][0]} ({traces.filter(t => sourceOf(t) === k).length})</option>)}
                  </select>
                </label>
              </div>
            </div>
            <div className="case-counts">
              {([
                ['solved','Evidence supports the answer or action.'],
                ['fake_success','The agent claimed success despite contrary evidence.'],
                ['failed','The answer or action failed a check.'],
                ['uncertain','Evidence is incomplete or inconclusive.'],
              ] as const).map(([key,hint]) => (
                <button key={key} aria-pressed={verdictFilter === key}
                  onClick={() => setVerdictFilter(verdictFilter === key ? 'all' : key)}>
                  <b><VerdictBadge verdict={key} />{rows.filter(t => t.evaluation.verdict === key).length}</b>
                  <small>{hint}</small>
                </button>
              ))}
            </div>
            {/* Filter Toolbar */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#5C5A55]" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by prompt, customer, or ID..."
                  className="w-full rounded-lg border border-[#E5E3DC] bg-white pl-9 pr-3 py-2 text-sm focus:border-[#111111] focus:outline-none"
                />
              </div>

              {verdictFilter !== 'all' && <button className="text-blue-700 text-sm" onClick={() => setVerdictFilter('all')}>Show all verdicts</button>}

              {activeGuardrails.length > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] border border-[#86EFAC] px-3 py-1 text-xs font-medium text-[#15803D]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {activeGuardrails.length} approved guardrail
                  {activeGuardrails.length > 1 ? 's' : ''} active on v2.0
                </span>
              )}
            </div>

            {/* Clean Master Table */}
            <div className="bg-white border border-[#E5E3DC] rounded-2xl overflow-hidden">
              {filteredTraces.length === 0 ? (
                <div className="p-12 text-center space-y-3">
                  <p className="text-base font-medium text-[#111111]">No matching interactions</p>
                  <p className="text-sm text-[#5C5A55]">
                    {rows.length ? 'Clear the search or verdict filter.' : 'Choose another source, import records or use Test chatbot.'}
                  </p>
                </div>
              ) : (
                <div>
                  <div className="md:hidden divide-y divide-stone-200">
                    {filteredTraces.map((t) => (
                      <div key={t.id} className="pb-3">
                      <button
                        onClick={() => inspect(t.id)}
                        className="block w-full text-left p-4 space-y-2"
                      >
                        <span className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
                          <VerdictBadge verdict={t.evaluation.verdict} />
                          {t.agent_version} · {duration(t.evaluation.metrics.latency_ms)}
                        </span>
                        <strong className="block text-sm">{t.title}</strong>
                        <span className="block text-xs text-stone-600">
                          {sourceLabel(t)} · {t.customer_name} · {t.created_at}
                        </span>
                      </button>
                      <div className="px-4">{deleteButton(t)}</div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E5E3DC] bg-[#FAF9F6] text-xs font-semibold text-[#5C5A55]">
                          <th className="py-3 px-4 w-10"></th>
                          <th className="py-3 px-4">Interaction</th>
                          <th className="py-3 px-4">Agent reply</th>
                          <th className="py-3 px-4">Verdict</th>
                          <th className="py-3 px-4">Time</th>
                          <th className="py-3 px-4">Version</th>
                          <th className="py-3 px-4">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E3DC] text-sm">
                        {filteredTraces.map((trace) => {
                          const userMsg =
                            trace.steps.find((s) => s.type === 'user_message')?.content ||
                            trace.title;
                          const botReply =
                            [...trace.steps].reverse().find((s) => s.type === 'final_reply')
                              ?.content || '';

                          return (
                            <tr
                              key={trace.id}
                              onClick={() => inspect(trace.id)}
                              className="cursor-pointer hover:bg-[#FAF9F6] transition-colors"
                            >
                              <td className="py-3.5 px-4">
                                {renderStatusIcon(trace.evaluation.verdict)}
                              </td>
                              <td className="py-3.5 px-4">
                                <button className="font-semibold text-left text-[#111111]" title={userMsg}>{trace.title}</button>
                                <div className="text-xs text-[#5C5A55]">
                                  {sourceLabel(trace)} · {trace.id.slice(0, 12)} · {trace.customer_name} ·{' '}
                                  {trace.created_at}
                                </div>
                              </td>

                              <td className="py-3.5 px-4 max-w-[250px]">
                                <div className="truncate text-[#5C5A55]">{botReply}</div>
                              </td>
                              <td className="py-3.5 px-4">
                                <VerdictBadge verdict={trace.evaluation.verdict} />
                              </td>
                              <td className="py-3.5 px-4 font-code text-xs text-[#5C5A55] whitespace-nowrap">
                                {duration(trace.evaluation.metrics.latency_ms)}
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="whitespace-nowrap rounded-md bg-[#F3F1EC] px-2 py-0.5 font-code text-xs text-[#111111]">
                                  {trace.agent_version}
                                </span>
                              </td>
                              <td className="py-3 px-4">{deleteButton(trace)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </motion.section>
        ) : activeTab === 'traces' && inspectedTrace ? (
          /* DETAIL VIEW: Opens cleanly when a single row is clicked */
          <motion.section
            key={`trace-detail-${inspectedTrace.id}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="max-w-6xl mx-auto px-6 py-7 space-y-6"
          >
            {/* Top Navigation + Counterfactual Replay CTA */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('traces')}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-white px-3 py-1.5 text-sm font-medium text-[#111111] hover:bg-[#FAF9F6]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  All interactions
                </button>
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="font-display text-xl font-semibold text-[#111111]">
                      {inspectedTrace.title}
                    </h1>
                    <VerdictBadge verdict={inspectedTrace.evaluation.verdict} size="md" />
                    <span className="whitespace-nowrap rounded-md bg-[#F3F1EC] px-2 py-0.5 font-code text-xs text-[#111111]">
                      {inspectedTrace.agent_version}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C5A55] mt-0.5">
                    {sourceLabel(inspectedTrace)} · {inspectedTrace.id} · {inspectedTrace.customer_name} ·{' '}
                    {inspectedTrace.created_at} ·{' '}
                    {duration(inspectedTrace.evaluation.metrics.latency_ms)}
                  </p>
                </div>
              </div>

              {inspectedTrace.evaluation_profile !== 'general' && inspectedTrace.evaluation.verdict !== 'solved' && (
                <button
                  type="button"
                  onClick={() => handleCounterfactualReplay(inspectedTrace.id)}
                  disabled={configured === false || replayingId === inspectedTrace.id}
                  className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[#2F54EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#2445CE] disabled:opacity-60"
                >
                  {replayingId === inspectedTrace.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {replayingId === inspectedTrace.id
                    ? 'Running isolated replay…'
                    : 'Try a rule on v2.0'}
                </button>
              )}
            </div>

            {/* Live Counterfactual Proof Card (Before vs Guardrail vs After Replay) */}
            {currentProof && (
              <div className="rounded-2xl border border-[#86EFAC] bg-[#ECFDF5] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#15803D]" />
                    <h2 className="font-display text-base font-semibold text-[#111111]">
                      {currentProof.after_trace.replay_mode === 'snapshot'
                        ? 'Replay from saved orders'
                        : 'Simulation from current orders'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => inspect(currentProof.after_trace.id)}
                    className="cursor-pointer inline-flex items-center gap-1 rounded-lg bg-white border border-[#86EFAC] px-3 py-1.5 text-xs font-semibold text-[#15803D] hover:bg-[#DCFCE7]"
                  >
                    Inspect replay
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="rounded-xl border border-[#A7F3D0] bg-white p-3.5 text-xs">
                  <span className="font-semibold text-[#15803D]">
                    Proposed rule for this replay only{' '}
                  </span>
                  <span className="text-[#111111]">{currentProof.learned_rule}</span>
                  <button
                    className="ml-3 font-bold text-blue-700"
                    onClick={() => {
                      setProposal(currentProof.learned_rule);
                      setActiveTab('compare');
                      window.history.replaceState(null, '', '/studio?tab=compare');
                    }}
                  >
                    Test in release gate →
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-[#FCA5A5] bg-white p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#5C5A55]">
                        Before ({currentProof.before_trace.agent_version})
                      </span>
                      <VerdictBadge verdict={currentProof.before_trace.evaluation.verdict} />
                    </div>
                    <p className="text-sm text-[#111111]">
                      {
                        [...currentProof.before_trace.steps]
                          .reverse()
                          .find((s) => s.type === 'final_reply')?.content
                      }
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#86EFAC] bg-white p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#15803D]">
                        Replay result ({currentProof.after_trace.agent_version} + Guardrail)
                      </span>
                      <VerdictBadge verdict={currentProof.after_trace.evaluation.verdict} />
                    </div>
                    <p className="text-sm text-[#111111]">
                      {
                        [...currentProof.after_trace.steps]
                          .reverse()
                          .find((s) => s.type === 'final_reply')?.content
                      }
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Sub-Tabs inside opened trace (Workflow | Input & Output | Metrics & outcome) */}
            <div className="inline-flex flex-wrap rounded-xl border border-[#E5E3DC] bg-white p-1">
              {(
                [
                  ['workflow', 'Evidence & verdict'],
                  ['io', 'Input & Output'],
                  ['attributes', 'Metrics & outcome'],
                ] as const
              ).map(([tabKey, tabLabel]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setDetailTab(tabKey)}
                  className={`cursor-pointer rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
                    detailTab === tabKey
                      ? 'bg-[#111111] text-white'
                      : 'text-[#5C5A55] hover:text-[#111111]'
                  }`}
                >
                  {tabLabel}
                </button>
              ))}
            </div>

            {detailTab === 'workflow' ? (
              <div className="space-y-6">
                <PromisePanel
                  key={inspectedTrace.id}
                  trace={inspectedTrace}
                  select={(id) => {
                    setSelectedStepId(id);
                    document
                      .getElementById('execution')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                />
                <div
                  id="execution"
                  className="bg-white border border-[#E5E3DC] rounded-2xl overflow-hidden"
                >
                  <div className="bg-[#FAF9F6]">
                    <ClayTraceCanvas
                      trace={inspectedTrace}
                      selectedStepId={selectedStepId}
                      onSelectStep={(id) => setSelectedStepId((prev) => (prev === id ? '' : id))}
                      showInlineDetail={true}
                    />
                  </div>
                </div>

                <div className="bg-white border border-[#E5E3DC] rounded-2xl p-6 space-y-5">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#111111]">
                      What happened & why
                    </h3>
                    <p className="text-sm text-[#5C5A55] mt-1">
                      {inspectedTrace.evaluation.verdict_reason}
                    </p>
                  </div>

                  {inspectedTrace.evaluation.evidence_chain.map((ev, i) => (
                    <div
                      key={i}
                      className={`grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border p-4 ${
                        ev.mismatch
                          ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                          : 'border-stone-200 bg-stone-50'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold text-[#5C5A55]">Agent claimed</div>
                        <p className="mt-1 text-sm font-medium text-[#111111]">“{ev.claim}”</p>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-[#5C5A55]">Actual record</div>
                        <p className="mt-1 font-code text-[13px] text-[#111111]">{ev.reality}</p>
                      </div>
                    </div>
                  ))}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {(
                      [
                        ['Answer accuracy', inspectedTrace.evaluation.dimensions.answer_accuracy],
                        ['Task completion', inspectedTrace.evaluation.dimensions.task_completion],
                        ['Role consistency', inspectedTrace.evaluation.dimensions.role_consistency],
                        ['Communication', inspectedTrace.evaluation.dimensions.communication],
                      ] as const
                    ).map(([label, dim]) => {
                      const isPass = dim.status === 'pass';
                      const isUncertain = dim.status === 'uncertain';
                      const cardStyle = isPass
                        ? 'bg-[#ECFDF5] border-[#86EFAC]'
                        : isUncertain
                          ? 'bg-[#FFFBEB] border-[#FCD34D]'
                          : 'bg-[#FEF2F2] border-[#FCA5A5]';

                      return (
                        <div
                          key={`${inspectedTrace.id}-${label}`}
                          className={`relative rounded-xl border p-5 pr-24 min-h-[120px] ${cardStyle}`}
                        >
                          <RubberStamp
                            status={dim.status}
                            stampKey={`${inspectedTrace.id}-${label}`}
                          />
                          <h4 className="text-base font-semibold text-[#111111]">{label}</h4>
                          <p className="mt-1.5 text-sm leading-relaxed text-[#2E2C29]">
                            {dim.summary}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {inspectedTrace.evaluation.verdict !== 'solved' && (
                    <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-5 space-y-2">
                      <div className="text-sm font-semibold text-[#111111]">
                        How to fix this issue
                      </div>
                      <p className="text-sm text-[#2E2C29]">
                        {inspectedTrace.evaluation.root_cause_fix.cause}
                      </p>
                      <ul className="space-y-1.5 text-sm text-[#5C5A55] list-disc pl-5">
                        {inspectedTrace.evaluation.root_cause_fix.recommended_steps.map(
                          (step, idx) => (
                            <li key={idx}>{step}</li>
                          ),
                        )}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            ) : detailTab === 'io' ? (
              <div className="bg-white border border-[#E5E3DC] rounded-2xl p-6 space-y-4">
                {inspectedTrace.steps.map((step, idx) => {
                  const isErr = step.status === 'error';
                  const isMissing = step.status === 'missing';
                  const isUser = step.type === 'user_message';
                  const isToolCall = step.type === 'tool_call';
                  const isPolicy = step.type === 'doc_lookup';

                  const cardTheme = isErr
                    ? 'bg-[#FEF2F2] border-[#FCA5A5]'
                    : isMissing
                      ? 'bg-[#FFFBEB] border-[#FCD34D]'
                      : isUser
                        ? 'bg-[#EFF6FF] border-[#BFDBFE]'
                        : isToolCall
                          ? 'bg-[#F5F3FF] border-[#DDD6FE]'
                          : isPolicy
                            ? 'bg-[#FAF9F6] border-[#E5E3DC]'
                            : 'bg-[#ECFDF5] border-[#86EFAC]';

                  const pillTheme = isErr
                    ? 'bg-[#FEE2E2] text-[#B91C1C]'
                    : isMissing
                      ? 'bg-[#FEF3C7] text-[#B45309]'
                      : isUser
                        ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                        : isToolCall
                          ? 'bg-[#EDE9FE] text-[#6D28D9]'
                          : isPolicy
                            ? 'bg-[#F3F1EC] text-[#5C5A55]'
                            : 'bg-[#DCFCE7] text-[#15803D]';

                  const pillLabel = isErr
                    ? 'Failed'
                    : isMissing
                      ? 'No Log'
                      : isUser
                        ? 'Customer'
                        : isToolCall
                          ? 'Action'
                          : isPolicy
                            ? 'Policy'
                            : 'Done';

                  return (
                    <div
                      key={step.id}
                      className={`rounded-2xl border p-5 space-y-2.5 ${cardTheme}`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-display text-[17px] font-semibold text-[#111111]">
                          {String(idx + 1).padStart(2, '0')} · {step.title}
                        </span>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${pillTheme}`}
                        >
                          {pillLabel}
                        </span>
                      </div>
                      <p className="text-[15.5px] leading-relaxed text-[#1E1D1A] whitespace-pre-wrap">
                        {step.content}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white border border-[#E5E3DC] rounded-2xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-[15px]">
                  <tbody className="divide-y divide-[#E5E3DC]">
                    {[
                      ['Trace ID', inspectedTrace.id],
                      ['Customer', inspectedTrace.customer_name],
                      ['Agent Version', inspectedTrace.agent_version],
                      ['Agent model', String(inspectedTrace.steps.at(-1)?.metadata?.model ?? 'Not reported')],
                      ['Evaluation scope', inspectedTrace.evaluation_profile === 'general' ? 'General assistant' : 'Support policy'],
                      ['Evaluation Method', inspectedTrace.evaluation.evaluation_method],
                      ['Verdict', inspectedTrace.evaluation.verdict],
                      ['Agent duration', duration(inspectedTrace.evaluation.metrics.latency_ms)],
                      [
                        'Agent tokens',
                        String(inspectedTrace.evaluation.metrics.tokens_used ?? 'Unknown'),
                      ],
                      ['Agent cost', money(inspectedTrace.evaluation.metrics.cost_usd)],
                      [
                        'Evaluation duration',
                        duration(inspectedTrace.evaluation.metrics.evaluation_latency_ms),
                      ],
                      [
                        'Evaluation tokens',
                        String(
                          inspectedTrace.evaluation.metrics.evaluation_tokens_used ?? 'Unknown',
                        ),
                      ],

                      [
                        'Outcome DB Resource',
                        inspectedTrace.outcome_record?.resource || 'No Outcome DB record',
                      ],
                      [
                        'Actual DB State',
                        inspectedTrace.outcome_record?.actual_state || 'Unavailable',
                      ],
                      [
                        'DB Verified',
                        inspectedTrace.outcome_record
                          ? String(inspectedTrace.outcome_record.verified)
                          : 'Missing',
                      ],
                    ].map(([k, v]) => (
                      <tr key={k}>
                        <td className="py-3.5 px-6 font-medium text-[#5C5A55] w-64 bg-[#FAF9F6]">
                          {k}
                        </td>
                        <td className="py-3.5 px-6 text-[15px] font-medium text-[#111111]">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </motion.section>
        ) : activeTab === 'incidents' ? (
          <IncidentPanel initialSource={source} onSource={switchSource} traces={traces} inspect={inspect} />
        ) : activeTab === 'impact' ? (
          <PolicyImpact initialSource={source} policy={workspace?.policy_docs || ''} traces={traces} />
        ) : activeTab === 'compare' ? (
          <ReleasePanel
            traces={traces}
            tests={regressionTests.filter(test => traces.some(t => t.id === test.source_trace_id && t.origin !== 'demo'))}
            active={activeGuardrails}
            inspect={inspect}
            sync={() => syncWorkspace(false)}
            proposal={proposal}
          />
        ) : (
          <section className="max-w-5xl mx-auto px-6 py-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-semibold">Company setup</h1>
                <p className="text-sm text-stone-600">
                  Set the context for new evaluations and sandbox conversations.
                </p>
              </div>

            </div>
            <fieldset
              disabled={savingConfig}
              onChange={() => {
                setConfigSaved(false);
                setConfigError('');
              }}
              className="min-w-0 bg-white border border-stone-200 rounded-2xl p-6 space-y-5"
            >
              <p className="text-sm text-stone-600">
                Paste text or upload a searchable PDF, DOCX, TXT or Markdown file up to 5 MB per
                upload. Review the extracted text before saving.
              </p>
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-4">
                  <label className="block text-sm font-semibold">
                    Company name
                    <input
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="mt-2 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-sm font-normal"
                    />
                  </label>
                  <DocumentField
                    title="Business scenario"
                    hint="Describe the business, its customers and the requests they make."
                    rows={4}
                    value={scenarioSummary}
                    change={setScenarioSummary}
                    onPending={updatePending}
                  />
                  <DocumentField
                    title="Expected agent behavior"
                    hint="Describe the role, communication style and escalation rules."
                    rows={5}
                    value={expectedBehavior}
                    change={setExpectedBehavior}
                    onPending={updatePending}
                  />
                </div>
                <div>
                  <DocumentField
                    title="Company policy and documents"
                    hint="Add product guides, FAQs and rules. Append more files one at a time."
                    rows={19}
                    value={policyDocs}
                    change={setPolicyDocs}
                    onPending={updatePending}
                  />
                  <p className="text-xs text-stone-500">
                    {policyDocs.length.toLocaleString()} / 50,000 characters
                  </p>
                </div>
              </div>
              <div className="border-t border-stone-200 pt-4 flex flex-wrap items-center justify-between gap-3">
                <div aria-live="polite" className="text-sm">
                  {configError ? (
                    <p role="alert" className="text-red-700">
                      {configError}
                    </p>
                  ) : pendingUploads ? (
                    'Finish or cancel each file preview before saving.'
                  ) : configSaved ? (
                    <p className="text-green-700">Saved to Studio and Sandbox.</p>
                  ) : (
                    'Changes apply when you save.'
                  )}
                </div>
                <button
                  disabled={savingConfig || pendingUploads > 0}
                  onClick={handleSaveConfig}
                  className="rounded-lg bg-black text-white text-sm font-semibold px-5 py-3 disabled:opacity-50"
                >
                  {savingConfig ? 'Saving…' : 'Save company setup'}
                </button>
              </div>
            </fieldset>

            <details>
              <summary className="cursor-pointer font-medium mb-3">
                Developer integration · Python example
              </summary>
              <div className="min-w-0 bg-[#141413] text-[#F5F5F4] rounded-2xl p-6 flex flex-col gap-6">
                <div className="flex items-center justify-between border-b border-[#5C5A55]/30 pb-4">
                  <div>
                    <h2 className="font-display text-base font-semibold">
                      Connect any support agent
                    </h2>
                    <p className="text-xs text-[#D1CEC5]">
                      POST live traces to http://127.0.0.1:8000/api/ingest
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(PYTHON_SDK_SNIPPET);
                      setCopiedSdk(true);
                      setTimeout(() => setCopiedSdk(false), 2000);
                    }}
                    className="cursor-pointer inline-flex items-center gap-1.5 bg-white/10 text-[#F5F5F4] px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-white/20"
                  >
                    {copiedSdk ? (
                      <Check className="w-3.5 h-3.5 text-[#34D399]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedSdk ? 'Copied' : 'Copy snippet'}
                  </button>
                </div>

                <pre className="bg-[#0A0A0A]/70 border border-[#5C5A55]/30 rounded-xl p-4 font-code text-xs text-[#F5F5F4] overflow-x-auto leading-relaxed">
                  {PYTHON_SDK_SNIPPET}
                </pre>
              </div>
            </details>
            <details><summary className="cursor-pointer">Data management</summary>
                {traces.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearTraces}
                    className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-white px-3 py-2 text-xs font-medium text-[#5C5A55] hover:text-[#DC2626] hover:border-[#FCA5A5]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete traces across all sources
                  </button>
                )}
            </details>
          </section>
        )}
      </main>

      <UploadTraceModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onTraceEvaluated={handleNewTrace}
        onImported={() => syncWorkspace(false)}
      />


    </Shell>
  );
}
