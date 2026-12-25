'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  InteractionTrace,
  RegressionTest,
  TraceStep,
  VerdictStatus,
  WorkspaceContext,
} from '@/types/agentScope';
import { VerdictBadge } from '@/components/VerdictBadge';
import { TraceFlowGraph } from '@/components/TraceFlowGraph';
import { PixiTraceVisualizer } from '@/components/PixiTraceVisualizer';
import { TraceWaterfall } from '@/components/TraceWaterfall';
import { UploadTraceModal } from '@/components/UploadTraceModal';
import { LiveSimulatorModal } from '@/components/LiveSimulatorModal';
import { ArrowUpRight, Check, Copy, Search } from 'lucide-react';

const PYTHON_SDK_SNIPPET = `import requests

# Drop this 1 call after your agent replies to trace & audit automatically
requests.post("http://127.0.0.1:8000/api/ingest", json={
    "customer_name": "Customer",
    "agent_version": "v1.0",
    "customer_message": user_prompt,
    "tool_calls": [
        {"name": "refund_api", "input": {"order_id": "123"}, "output": tool_res, "ok": tool_ok}
    ],
    "agent_reply": bot_reply,
    "outcome_record": {
        "resource": "Order #123",
        "expected_state": "REFUNDED",
        "actual_state": db_status,
        "verified": db_status == "REFUNDED"
    }
})`;

export default function AgentScopeDashboard() {
  const [mounted, setMounted] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspaceContext | null>(null);
  const [traces, setTraces] = useState<InteractionTrace[]>([]);
  const [regressionTests, setRegressionTests] = useState<RegressionTest[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [selectedStepId, setSelectedStepId] = useState<string>('');
  const [verdictFilter, setVerdictFilter] = useState<VerdictStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'traces' | 'compare' | 'setup'>('traces');
  const [vizMode, setVizMode] = useState<'pipeline' | 'graph' | 'timeline'>('pipeline');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isSimOpen, setIsSimOpen] = useState(false);
  const [backendError, setBackendError] = useState(false);

  // Editable Organizer Scenario / Policy state
  const [companyName, setCompanyName] = useState('');
  const [scenarioSummary, setScenarioSummary] = useState('');
  const [policyDocs, setPolicyDocs] = useState('');
  const [expectedBehavior, setExpectedBehavior] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSaved, setConfigSaved] = useState(false);
  const [copiedSdk, setCopiedSdk] = useState(false);

  const syncWorkspace = useCallback(async (selectFirstIfEmpty = false) => {
    try {
      const res = await fetch('/api/backend/workspace');
      if (!res.ok) throw new Error('FastAPI unreachable');
      const data: WorkspaceContext = await res.json();
      setWorkspace(data);
      setTraces((prev) =>
        JSON.stringify(prev) === JSON.stringify(data.traces) ? prev : data.traces
      );
      setRegressionTests((prev) =>
        JSON.stringify(prev) === JSON.stringify(data.regression_tests)
          ? prev
          : data.regression_tests
      );
      setBackendError(false);

      if (selectFirstIfEmpty) {
        setCompanyName(data.company_name);
        setScenarioSummary(data.scenario_summary);
        setPolicyDocs(data.policy_docs);
        setExpectedBehavior(data.expected_behavior);

        const params = new URLSearchParams(window.location.search);
        const queryTrace = params.get('trace');
        if (queryTrace && data.traces.some((t) => t.id === queryTrace)) {
          setSelectedId(queryTrace);
        } else if (data.traces.length > 0) {
          setSelectedId((prev) => prev || data.traces[0].id);
        }
      }
    } catch {
      setBackendError(true);
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    syncWorkspace(true);
    const timer = setInterval(() => syncWorkspace(false), 3000);
    return () => clearInterval(timer);
  }, [syncWorkspace]);

  const selectedTrace = useMemo(
    () => traces.find((t) => t.id === selectedId) || traces[0] || null,
    [traces, selectedId]
  );

  // Keep selectedStepId pointing to a valid step on the selected trace
  const activeStep: TraceStep | null = useMemo(() => {
    if (!selectedTrace || selectedTrace.steps.length === 0) return null;
    return (
      selectedTrace.steps.find((s) => s.id === selectedStepId) ||
      selectedTrace.steps[selectedTrace.steps.length - 1]
    );
  }, [selectedTrace, selectedStepId]);

  const filteredTraces = useMemo(() => {
    return traces.filter((t) => {
      const matchesVerdict =
        verdictFilter === 'all' || t.evaluation.verdict === verdictFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.customer_name.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q);
      return matchesVerdict && matchesSearch;
    });
  }, [traces, verdictFilter, searchQuery]);

  const stats = useMemo(() => {
    return {
      total: traces.length,
      fakeSuccess: traces.filter((t) => t.evaluation.verdict === 'fake_success').length,
      solved: traces.filter((t) => t.evaluation.verdict === 'solved').length,
      uncertain: traces.filter((t) => t.evaluation.verdict === 'uncertain').length,
    };
  }, [traces]);

  async function handleTurnIntoTest(trace: InteractionTrace) {
    if (regressionTests.some((r) => r.source_trace_id === trace.id)) return;
    try {
      const res = await fetch('/api/backend/regression-tests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trace_id: trace.id }),
      });
      if (res.ok) {
        const created: RegressionTest = await res.json();
        setRegressionTests((prev) => [created, ...prev]);
        setActiveTab('compare');
      }
    } catch (err) {
      console.error('Failed to add regression test:', err);
    }
  }

  function handleNewTrace(newTrace: InteractionTrace) {
    setTraces((prev) => [newTrace, ...prev]);
    setSelectedId(newTrace.id);
    setSelectedStepId('');
    setActiveTab('traces');
  }

  async function handleSaveConfig() {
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
      if (res.ok) {
        const updated: WorkspaceContext = await res.json();
        setWorkspace(updated);
        setConfigSaved(true);
        setTimeout(() => setConfigSaved(false), 3000);
      }
    } finally {
      setSavingConfig(false);
    }
  }

  const alreadyATest =
    selectedTrace &&
    regressionTests.some((r) => r.source_trace_id === selectedTrace.id);

  if (!mounted) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#FFFFEB] text-[#1A1A1A]">
      {/* Header */}
      <header className="border-b border-[#E4E4D0] bg-[#FFFFEB]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-baseline gap-3">
            <h1 className="font-display text-xl font-bold tracking-tight">
              AgentScope
            </h1>
            <span className="font-serif-italic text-sm text-[#4A4A43]">
              verify what actually happened
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <nav className="flex items-center gap-1 rounded-full bg-[#F6F6E0] p-1">
              {(
                [
                  ['traces', 'Traces'],
                  ['compare', 'Compare'],
                  ['setup', 'Setup & SDK'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setActiveTab(key)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                    activeTab === key
                      ? 'bg-[#1A1A1A] text-[#FFFFEB]'
                      : 'text-[#4A4A43] hover:text-[#1A1A1A]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <a
                href="/sandbox"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-[#1A1A1A] bg-[#F0D7FF] px-4 py-1.5 text-xs font-semibold text-[#1A1A1A] hover:bg-[#e5beff]"
              >
                Open Live Chatbot
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <button
                onClick={() => setIsSimOpen(true)}
                className="rounded-full border border-[#E4E4D0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1A1A1A] hover:bg-[#F6F6E0]"
              >
                Quick Sim
              </button>
              <button
                onClick={() => setIsUploadOpen(true)}
                className="rounded-full bg-[#034F46] px-4 py-1.5 text-xs font-semibold text-[#FFFFEB] hover:bg-[#023b34]"
              >
                Upload
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8 space-y-8">
        {/* 4 Summary Metrics */}
        <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="rounded-2xl border border-[#E4E4D0] bg-white p-5">
            <div className="text-xs font-medium text-[#8C8C80]">Total chats</div>
            <div className="mt-1 font-display text-3xl font-bold">{stats.total}</div>
          </div>

          <div className="rounded-2xl border-2 border-[#1A1A1A] bg-white p-5 shadow-[3px_3px_0px_#1A1A1A]">
            <div className="text-xs font-medium text-[#9A240C]">Fake success</div>
            <div className="mt-1 font-display text-3xl font-bold text-[#9A240C]">
              {stats.fakeSuccess}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E4D0] bg-white p-5">
            <div className="text-xs font-medium text-[#034F46]">Solved</div>
            <div className="mt-1 font-display text-3xl font-bold text-[#034F46]">
              {stats.solved}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E4D0] bg-white p-5">
            <div className="text-xs font-medium text-[#7C4200]">Uncertain</div>
            <div className="mt-1 font-display text-3xl font-bold text-[#7C4200]">
              {stats.uncertain}
            </div>
          </div>
        </section>

        {backendError ? (
          <div className="rounded-2xl border border-[#FF6C4C] bg-[#FFF1EE] p-6 text-sm text-[#9A240C]">
            FastAPI backend is not reachable on port 8000.
          </div>
        ) : activeTab === 'traces' && selectedTrace ? (
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Trace List */}
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#8C8C80]" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search chats..."
                    className="w-full rounded-full border border-[#E4E4D0] bg-white pl-8 pr-3 py-1.5 text-xs focus:border-[#1A1A1A] focus:outline-none"
                  />
                </div>
                <select
                  value={verdictFilter}
                  onChange={(e) =>
                    setVerdictFilter(e.target.value as VerdictStatus | 'all')
                  }
                  className="rounded-full border border-[#E4E4D0] bg-white px-3 py-1.5 text-xs font-medium text-[#4A4A43] focus:outline-none"
                >
                  <option value="all">All</option>
                  <option value="fake_success">Fake success</option>
                  <option value="failed">Failed</option>
                  <option value="uncertain">Uncertain</option>
                  <option value="solved">Solved</option>
                </select>
              </div>

              <div className="space-y-2 max-h-[820px] overflow-y-auto pr-1">
                {filteredTraces.map((trace) => {
                  const isSelected = trace.id === selectedTrace.id;
                  return (
                    <button
                      key={trace.id}
                      onClick={() => {
                        setSelectedId(trace.id);
                        setSelectedStepId('');
                      }}
                      className={`w-full rounded-2xl p-4 text-left transition ${
                        isSelected
                          ? 'border-2 border-[#1A1A1A] bg-white shadow-[3px_3px_0px_#1A1A1A]'
                          : 'border border-[#E4E4D0] bg-[#F6F6E0]/60 hover:bg-white'
                      }`}
                    >
                      <div className="font-display text-sm font-bold text-[#1A1A1A]">
                        {trace.title}
                      </div>
                      <div className="mt-2.5 flex items-center justify-between">
                        <VerdictBadge verdict={trace.evaluation.verdict} />
                        <span className="text-xs text-[#8C8C80]">
                          {trace.customer_name} · {trace.agent_version}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Trace Inspector */}
            <div className="lg:col-span-8">
              <div className="rounded-2xl border-2 border-[#1A1A1A] bg-white p-6 shadow-[4px_4px_0px_#1A1A1A] space-y-6">
                {/* Trace Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E4D0] pb-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5">
                      <VerdictBadge
                        verdict={selectedTrace.evaluation.verdict}
                        size="md"
                      />
                      <span className="text-xs text-[#8C8C80]">
                        {selectedTrace.id} · {selectedTrace.agent_version}
                      </span>
                    </div>
                    <h2 className="font-display text-2xl font-bold">
                      {selectedTrace.title}
                    </h2>
                    <p className="text-sm text-[#4A4A43]">
                      {selectedTrace.evaluation.verdict_reason}
                    </p>
                  </div>

                  {selectedTrace.evaluation.verdict !== 'solved' && (
                    <button
                      onClick={() => handleTurnIntoTest(selectedTrace)}
                      disabled={Boolean(alreadyATest)}
                      className="rounded-full border border-[#1A1A1A] bg-[#F0D7FF] px-4 py-2 text-xs font-semibold text-[#1A1A1A] hover:bg-[#e5beff] disabled:opacity-50"
                    >
                      {alreadyATest ? 'Added to tests' : 'Turn failure into test'}
                    </button>
                  )}
                </div>

                {/* Visualizer Switcher */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#4A4A43]">
                      Execution flow (click any step to inspect)
                    </span>
                    <div className="flex rounded-full bg-[#F6F6E0] p-0.5 text-xs">
                      {(
                        [
                          ['pipeline', 'Pipeline'],
                          ['graph', 'Graph'],
                          ['timeline', 'Timeline'],
                        ] as const
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          onClick={() => setVizMode(mode)}
                          className={`rounded-full px-3 py-1 font-medium transition ${
                            vizMode === mode
                              ? 'bg-[#1A1A1A] text-[#FFFFEB]'
                              : 'text-[#4A4A43]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {vizMode === 'pipeline' && (
                    <PixiTraceVisualizer
                      steps={selectedTrace.steps}
                      verdict={selectedTrace.evaluation.verdict}
                      outcomeRecord={selectedTrace.outcome_record}
                      selectedStepId={activeStep?.id}
                      onSelectStep={(id) => setSelectedStepId(id)}
                    />
                  )}
                  {vizMode === 'graph' && (
                    <TraceFlowGraph
                      steps={selectedTrace.steps}
                      verdict={selectedTrace.evaluation.verdict}
                      outcomeRecord={selectedTrace.outcome_record}
                    />
                  )}
                  {vizMode === 'timeline' && (
                    <TraceWaterfall steps={selectedTrace.steps} />
                  )}
                </div>

                {/* LangSmith-style Step Tree + Full Step Payload Inspector */}
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#E4E4D0] bg-[#FFFFEB] p-4 md:grid-cols-12">
                  <div className="md:col-span-5 space-y-1.5 border-b md:border-b-0 md:border-r border-[#E4E4D0] pb-3 md:pb-0 md:pr-3">
                    <div className="text-xs font-semibold text-[#8C8C80] mb-2">
                      Trace steps
                    </div>
                    {selectedTrace.steps.map((step, index) => {
                      const isStepActive = activeStep?.id === step.id;
                      const dotColor =
                        step.status === 'error'
                          ? 'bg-[#FF6C4C]'
                          : step.status === 'warning' || step.status === 'missing'
                            ? 'bg-[#FFA946]'
                            : 'bg-[#034F46]';
                      return (
                        <button
                          key={step.id}
                          onClick={() => setSelectedStepId(step.id)}
                          className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${
                            isStepActive
                              ? 'bg-white border border-[#1A1A1A] font-semibold'
                              : 'hover:bg-white/70 text-[#4A4A43]'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span className={`h-2 w-2 rounded-full shrink-0 ${dotColor}`} />
                            <span className="truncate">
                              {index + 1}. {step.title}
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-[#8C8C80] ml-2">
                            {step.duration_ms}ms
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="md:col-span-7 space-y-2">
                    {activeStep && (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="font-display text-sm font-bold text-[#1A1A1A]">
                            {activeStep.title}
                          </span>
                          <span className="font-mono text-[11px] text-[#8C8C80]">
                            {activeStep.timestamp} · {activeStep.duration_ms}ms
                          </span>
                        </div>
                        <pre className="whitespace-pre-wrap break-words rounded-lg border border-[#E4E4D0] bg-white p-3 font-mono text-xs text-[#1A1A1A] max-h-48 overflow-y-auto">
                          {activeStep.content}
                        </pre>
                      </>
                    )}
                  </div>
                </div>

                {/* Claim vs Actual */}
                {selectedTrace.evaluation.evidence_chain.map((ev, i) => (
                  <div
                    key={i}
                    className={`grid grid-cols-1 gap-4 rounded-xl border p-4 md:grid-cols-2 ${
                      ev.mismatch
                        ? 'border-[#FF6C4C]/50 bg-[#FFF1EE]'
                        : 'border-[#34D399]/50 bg-[#34D399]/10'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#8C8C80]">
                        Agent claimed
                      </div>
                      <p className="mt-1 text-sm text-[#1A1A1A]">“{ev.claim}”</p>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[#8C8C80]">
                        Actual record
                      </div>
                      <p className="mt-1 font-mono text-xs text-[#1A1A1A]">
                        {ev.reality}
                      </p>
                    </div>
                  </div>
                ))}

                {/* 4 Dimensions */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {(
                    [
                      ['Answer accuracy', selectedTrace.evaluation.dimensions.answer_accuracy],
                      ['Task completion', selectedTrace.evaluation.dimensions.task_completion],
                      ['Role consistency', selectedTrace.evaluation.dimensions.role_consistency],
                      ['Communication', selectedTrace.evaluation.dimensions.communication],
                    ] as const
                  ).map(([label, dim]) => (
                    <div
                      key={label}
                      className="rounded-xl border border-[#E4E4D0] bg-[#FFFFEB] p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">{label}</span>
                        <span
                          className={`text-xs font-bold capitalize ${
                            dim.status === 'pass'
                              ? 'text-[#034F46]'
                              : dim.status === 'uncertain'
                                ? 'text-[#7C4200]'
                                : 'text-[#9A240C]'
                          }`}
                        >
                          {dim.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#4A4A43]">{dim.summary}</p>
                    </div>
                  ))}
                </div>

                {/* Fix suggestion */}
                {selectedTrace.evaluation.verdict !== 'solved' && (
                  <div className="rounded-xl border border-[#E4E4D0] bg-[#F0D7FF]/35 p-4 space-y-2">
                    <div className="text-xs font-semibold text-[#034F46]">
                      How to fix
                    </div>
                    <p className="text-sm font-medium text-[#1A1A1A]">
                      {selectedTrace.evaluation.root_cause_fix.cause}
                    </p>
                    <ul className="space-y-1 text-xs text-[#4A4A43] list-disc pl-4">
                      {selectedTrace.evaluation.root_cause_fix.recommended_steps.map(
                        (step, idx) => (
                          <li key={idx}>{step}</li>
                        )
                      )}
                    </ul>
                  </div>
                )}

                <div className="flex items-center gap-6 border-t border-[#E4E4D0] pt-4 text-xs text-[#8C8C80]">
                  <span>
                    {(selectedTrace.evaluation.metrics.latency_ms / 1000).toFixed(2)}s
                  </span>
                  <span>
                    ${selectedTrace.evaluation.metrics.cost_usd.toFixed(5)}
                  </span>
                  <span>{selectedTrace.evaluation.metrics.tokens_used} tokens</span>
                </div>
              </div>
            </div>
          </section>
        ) : activeTab === 'compare' ? (
          <section className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-[#E4E4D0] bg-white p-5">
                <div className="text-xs text-[#8C8C80]">Agent v1.0</div>
                <div className="mt-1 font-display text-3xl font-bold text-[#9A240C]">
                  25% pass
                </div>
              </div>
              <div className="rounded-2xl border-2 border-[#1A1A1A] bg-[#034F46] p-5 text-[#FFFFEB] shadow-[3px_3px_0px_#1A1A1A]">
                <div className="text-xs text-[#F0D7FF]">Agent v2.0</div>
                <div className="mt-1 font-display text-3xl font-bold">
                  100% pass
                </div>
              </div>
              <div className="rounded-2xl border border-[#E4E4D0] bg-white p-5">
                <div className="text-xs text-[#8C8C80]">Regression tests</div>
                <div className="mt-1 font-display text-3xl font-bold">
                  {regressionTests.length}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E4E4D0] bg-white p-6">
              <h2 className="font-display text-lg font-bold">Regression tests</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E4E4D0] text-xs text-[#8C8C80]">
                      <th className="py-2.5 pr-4 font-medium">Scenario</th>
                      <th className="py-2.5 pr-4 font-medium">Rule</th>
                      <th className="py-2.5 pr-4 font-medium">v1.0</th>
                      <th className="py-2.5 font-medium">v2.0</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4D0]">
                    {regressionTests.map((test) => (
                      <tr key={test.id}>
                        <td className="py-3 pr-4 font-semibold">{test.title}</td>
                        <td className="py-3 pr-4 text-xs text-[#4A4A43]">
                          {test.rule_checked}
                        </td>
                        <td className="py-3 pr-4 text-xs font-bold text-[#9A240C]">
                          Fail
                        </td>
                        <td className="py-3 text-xs font-bold text-[#034F46]">
                          Pass
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : (
          /* Setup & SDK Integration Tab */
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Dynamic Organizer Scenario & Policy Config */}
            <div className="lg:col-span-7 rounded-2xl border-2 border-[#1A1A1A] bg-white p-6 shadow-[4px_4px_0px_#1A1A1A] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold">
                    Company Scenario & Policy
                  </h2>
                  <p className="text-xs text-[#4A4A43]">
                    Update these fields with organizer docs to dynamically reconfigure both the Evaluator and Live Chatbot
                  </p>
                </div>
                <a
                  href="/sandbox"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full bg-[#F0D7FF] px-3.5 py-1.5 text-xs font-semibold text-[#1A1A1A]"
                >
                  Test in Chatbot
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A4A43] mb-1">
                  Company Name
                </label>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full rounded-xl border border-[#E4E4D0] bg-[#FFFFEB] px-3 py-2 text-sm focus:border-[#1A1A1A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A4A43] mb-1">
                  Policy Documents
                </label>
                <textarea
                  rows={6}
                  value={policyDocs}
                  onChange={(e) => setPolicyDocs(e.target.value)}
                  className="w-full rounded-xl border border-[#E4E4D0] bg-[#FFFFEB] p-3 font-mono text-xs focus:border-[#1A1A1A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A4A43] mb-1">
                  Expected Agent Behavior
                </label>
                <textarea
                  rows={4}
                  value={expectedBehavior}
                  onChange={(e) => setExpectedBehavior(e.target.value)}
                  className="w-full rounded-xl border border-[#E4E4D0] bg-[#FFFFEB] p-3 font-mono text-xs focus:border-[#1A1A1A] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-semibold text-[#034F46]">
                  {configSaved ? 'Saved and synced with Live Chatbot!' : ''}
                </span>
                <button
                  onClick={handleSaveConfig}
                  disabled={savingConfig}
                  className="rounded-full bg-[#034F46] px-5 py-2 text-xs font-semibold text-[#FFFFEB] hover:bg-[#023b34] disabled:opacity-60"
                >
                  {savingConfig ? 'Saving...' : 'Save & Sync Chatbot'}
                </button>
              </div>
            </div>

            {/* Connect Any External Chatbot (SDK / Webhook) */}
            <div className="lg:col-span-5 rounded-2xl border border-[#E4E4D0] bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold">
                    Connect any agent
                  </h2>
                  <p className="text-xs text-[#4A4A43]">
                    Stream traces from any external Python or JS chatbot to AgentScope
                  </p>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(PYTHON_SDK_SNIPPET);
                    setCopiedSdk(true);
                    setTimeout(() => setCopiedSdk(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E4E4D0] px-3 py-1.5 text-xs font-semibold hover:bg-[#F6F6E0]"
                >
                  {copiedSdk ? <Check className="h-3.5 w-3.5 text-[#034F46]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedSdk ? 'Copied' : 'Copy'}
                </button>
              </div>

              <div className="rounded-xl bg-[#F6F6E0] px-3.5 py-2.5 text-xs">
                <span className="font-semibold">Ingest Endpoint: </span>
                <code className="font-mono text-[#034F46]">
                  POST http://127.0.0.1:8000/api/ingest
                </code>
              </div>

              <pre className="overflow-x-auto rounded-xl border border-[#E4E4D0] bg-[#FFFFEB] p-3.5 font-mono text-[11px] leading-relaxed text-[#1A1A1A]">
                {PYTHON_SDK_SNIPPET}
              </pre>
            </div>
          </section>
        )}
      </main>

      <UploadTraceModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onTraceEvaluated={handleNewTrace}
        defaultPolicyDocs={workspace?.policy_docs || ''}
      />

      <LiveSimulatorModal
        isOpen={isSimOpen}
        onClose={() => setIsSimOpen(false)}
        onSimulated={handleNewTrace}
      />
    </div>
  );
}
