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
import { ClayTraceCanvas } from '@/components/ClayTraceCanvas';
import { TraceFlowGraph } from '@/components/TraceFlowGraph';
import { PixiTraceVisualizer } from '@/components/PixiTraceVisualizer';
import { TraceWaterfall } from '@/components/TraceWaterfall';
import { UploadTraceModal } from '@/components/UploadTraceModal';
import { LiveSimulatorModal } from '@/components/LiveSimulatorModal';
import { ArrowRight, ArrowUpRight, Check, Copy, Plus, Search } from 'lucide-react';

const PYTHON_SDK_SNIPPET = `import requests

# Stream any agent turn & outcome record to AgentScope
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
  const [workspace, setWorkspace] = useState<WorkspaceContext | null>(null);
  const [traces, setTraces] = useState<InteractionTrace[]>([]);
  const [regressionTests, setRegressionTests] = useState<RegressionTest[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [selectedStepId, setSelectedStepId] = useState<string>('');
  const [verdictFilter, setVerdictFilter] = useState<VerdictStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'traces' | 'compare' | 'setup'>('traces');
  const [vizMode, setVizMode] = useState<'canvas' | 'pipeline' | 'graph' | 'timeline'>('canvas');
  const [showcaseTab, setShowcaseTab] = useState<'v1' | 'v2'>('v1');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isSimOpen, setIsSimOpen] = useState(false);
  const [backendError, setBackendError] = useState(false);

  // Editable Organizer Scenario & Policy state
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
    syncWorkspace(true);
    const timer = setInterval(() => syncWorkspace(false), 3000);
    return () => clearInterval(timer);
  }, [syncWorkspace]);

  const selectedTrace = useMemo(
    () => traces.find((t) => t.id === selectedId) || traces[0] || null,
    [traces, selectedId]
  );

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

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111111] flex flex-col">
      {/* Clay Workflows Sticky Top Navigation */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-xs border-b border-[#E5E3DC]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <a href="#top" className="flex items-center gap-2.5 text-[#111111]">
              <svg width="26" height="22" viewBox="0 0 26 22" fill="none" aria-hidden="true">
                <path d="M2 18C2 9.71573 6.92487 3 13 3C19.0751 3 24 9.71573 24 18" stroke="#F48FB1" strokeWidth="4.5" strokeLinecap="round" />
                <path d="M5.5 18C5.5 11.9249 8.85786 7 13 7C17.1421 7 20.5 11.9249 20.5 18" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" />
                <path d="M9 18C9 14.134 10.7909 11 13 11C15.2091 11 17 14.134 17 18" stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round" />
              </svg>
              <span className="font-display text-xl font-semibold tracking-tight">
                agentscope
              </span>
            </a>

            <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
              {(
                [
                  ['traces', 'Workflows & Traces'],
                  ['compare', 'v1 vs v2'],
                  ['setup', 'Setup & SDK'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setActiveTab(key)}
                  className={`text-sm font-medium transition-colors ${
                    activeTab === key
                      ? 'text-[#111111] font-semibold'
                      : 'text-[#5C5A55] hover:text-[#111111]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden lg:flex items-center gap-1 pr-3 border-r border-[#E5E3DC]">
              <kbd className="px-1.5 py-0.5 rounded-sm border border-[#E5E3DC] bg-white text-[#5C5A55] text-[11px] font-medium">
                ⌘
              </kbd>
              <kbd className="px-1.5 py-0.5 rounded-sm border border-[#E5E3DC] bg-white text-[#5C5A55] text-[11px] font-medium">
                K
              </kbd>
            </div>

            <a
              href="/sandbox"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 bg-[#F0EEEB] text-[#171717] px-3.5 py-2 rounded-lg text-xs font-medium hover:bg-[#E5E3DC] transition-colors"
            >
              Open Live Chatbot
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>

            <button
              onClick={() => setIsUploadOpen(true)}
              className="inline-flex items-center gap-1.5 bg-[#0A0A0A] text-white px-4 py-2 rounded-lg text-xs font-medium hover:bg-[#2E2C29] transition-colors"
            >
              Upload trace
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {backendError ? (
          <div className="max-w-4xl mx-auto px-6 py-12">
            <div className="rounded-2xl border border-[#FF6B78] bg-[#FEE2E2]/40 p-6 text-sm text-[#B91C1C]">
              FastAPI backend is not reachable on port 8000. Run uvicorn on port 8000 and refresh.
            </div>
          </div>
        ) : activeTab === 'traces' ? (
          <>
            {/* Hero Section with Clay Workflow Canvas */}
            <section className="pt-10 pb-10 px-6">
              <div className="max-w-4xl mx-auto text-center mb-8">
                <h1 className="font-display text-4xl lg:text-5xl font-semibold tracking-tight text-[#111111] mb-3">
                  Trace AI agents on real execution evidence
                </h1>
                <p className="text-base text-[#5C5A55] max-w-2xl mx-auto mb-6">
                  Verify whether support chatbots actually solved the customer&apos;s request against tool outputs, policy docs, and database records.
                </p>

                {/* 4 Clean Stat Pills */}
                <div className="inline-flex flex-wrap items-center justify-center gap-2 bg-[#FAF9F6] border border-[#E5E3DC] rounded-full p-1.5">
                  <span className="px-3.5 py-1 rounded-full bg-white border border-[#E5E3DC] text-xs font-medium text-[#111111]">
                    Total: <strong>{stats.total}</strong>
                  </span>
                  <span className="px-3.5 py-1 rounded-full bg-[#FEE2E2] text-xs font-medium text-[#B91C1C]">
                    Fake success: <strong>{stats.fakeSuccess}</strong>
                  </span>
                  <span className="px-3.5 py-1 rounded-full bg-[#F2F7D6] text-xs font-medium text-[#3F520A]">
                    Solved: <strong>{stats.solved}</strong>
                  </span>
                  <span className="px-3.5 py-1 rounded-full bg-[#FEF3C7] text-xs font-medium text-[#B45309]">
                    Uncertain: <strong>{stats.uncertain}</strong>
                  </span>
                </div>
              </div>

              {/* Clay Workflow Window Frame */}
              {selectedTrace && (
                <div
                  className="max-w-6xl mx-auto rounded-2xl border border-[#E5E3DC] p-5 lg:p-8 bg-cover bg-center"
                  style={{
                    backgroundImage: `linear-gradient(rgba(243, 241, 236, 0.86), rgba(243, 241, 236, 0.92)), url('/images/image_3.png')`,
                  }}
                >
                  <div className="bg-[#FAF9F6] border border-[#E5E3DC] rounded-xl overflow-hidden shadow-sm">
                    {/* Window Chrome */}
                    <div className="bg-white border-b border-[#E5E3DC] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#D1CEC5]" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#D1CEC5]" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#D1CEC5]" />
                        <span className="ml-2 text-xs font-medium text-[#5C5A55]">
                          {selectedTrace.id} · {selectedTrace.title}
                        </span>
                        <VerdictBadge verdict={selectedTrace.evaluation.verdict} />
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] p-0.5 text-xs">
                          {(
                            [
                              ['canvas', 'Workflow'],
                              ['pipeline', 'Pipeline'],
                              ['graph', 'Graph'],
                              ['timeline', 'Timeline'],
                            ] as const
                          ).map(([mode, label]) => (
                            <button
                              key={mode}
                              onClick={() => setVizMode(mode)}
                              className={`rounded-md px-2.5 py-1 font-medium transition ${
                                vizMode === mode
                                  ? 'bg-[#0A0A0A] text-white'
                                  : 'text-[#5C5A55] hover:text-[#111111]'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        <button
                          onClick={() => setIsSimOpen(true)}
                          className="inline-flex items-center gap-1 bg-[#2F54EB] text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:opacity-90"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Simulate
                        </button>
                      </div>
                    </div>

                    {vizMode === 'canvas' && (
                      <ClayTraceCanvas
                        trace={selectedTrace}
                        selectedStepId={activeStep?.id}
                        onSelectStep={(id) => setSelectedStepId(id)}
                      />
                    )}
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
                </div>
              )}
            </section>

            {/* Proven Workflows Split Inspector */}
            {selectedTrace && (
              <section className="py-12 border-t border-[#E5E3DC] px-6 bg-[#FAF9F6]">
                <div className="max-w-6xl mx-auto">
                  <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                    <div>
                      <h2 className="font-display text-2xl font-semibold text-[#111111]">
                        Recorded interactions & run traces
                      </h2>
                      <p className="text-sm text-[#5C5A55]">
                        Select any conversation on the left to inspect its step payloads, claim vs outcome proof, and fix suggestions.
                      </p>
                    </div>
                    {selectedTrace.evaluation.verdict !== 'solved' && (
                      <button
                        onClick={() => handleTurnIntoTest(selectedTrace)}
                        disabled={Boolean(alreadyATest)}
                        className="inline-flex items-center gap-1.5 bg-[#0A0A0A] text-white px-4 py-2 rounded-lg text-xs font-medium hover:bg-[#2E2C29] disabled:opacity-50"
                      >
                        {alreadyATest ? 'Added to regression suite' : 'Turn failure into test'}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left Trace Selector List */}
                    <div className="lg:col-span-5 flex flex-col gap-3">
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#5C5A55]" />
                          <input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search traces..."
                            className="w-full rounded-lg border border-[#E5E3DC] bg-white pl-8 pr-3 py-2 text-xs focus:border-[#0A0A0A] focus:outline-none"
                          />
                        </div>
                        <select
                          value={verdictFilter}
                          onChange={(e) =>
                            setVerdictFilter(e.target.value as VerdictStatus | 'all')
                          }
                          className="rounded-lg border border-[#E5E3DC] bg-white px-3 py-2 text-xs font-medium text-[#111111] focus:outline-none"
                        >
                          <option value="all">All</option>
                          <option value="fake_success">Fake success</option>
                          <option value="failed">Failed</option>
                          <option value="uncertain">Uncertain</option>
                          <option value="solved">Solved</option>
                        </select>
                      </div>

                      <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
                        {filteredTraces.map((trace) => {
                          const isSelected = trace.id === selectedTrace.id;
                          return (
                            <button
                              key={trace.id}
                              onClick={() => {
                                setSelectedId(trace.id);
                                setSelectedStepId('');
                              }}
                              className={`w-full text-left bg-white rounded-xl p-4 transition-colors ${
                                isSelected
                                  ? 'border-2 border-[#0A0A0A]'
                                  : 'border border-[#E5E3DC] hover:border-[#D1CEC5]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span className="font-semibold text-sm text-[#111111]">
                                  {trace.title}
                                </span>
                                <VerdictBadge verdict={trace.evaluation.verdict} />
                              </div>
                              <p className="text-xs text-[#5C5A55] line-clamp-1">
                                {trace.evaluation.verdict_reason}
                              </p>
                              <div className="mt-2 text-[11px] text-[#5C5A55]">
                                {trace.id} · {trace.customer_name} · {trace.agent_version}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Right Run Trace Inspector */}
                    <div className="lg:col-span-7 bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E3DC]">
                        <div className="flex items-center gap-2.5">
                          <span className="font-semibold text-sm text-[#111111]">
                            Run trace
                          </span>
                          <VerdictBadge verdict={selectedTrace.evaluation.verdict} />
                        </div>
                        <div className="flex items-center gap-2 text-xs text-[#5C5A55]">
                          <span>{selectedTrace.customer_name}</span>
                          <span className="bg-[#FAF9F6] border border-[#E5E3DC] px-2 py-0.5 rounded-sm font-code text-[11px]">
                            {(selectedTrace.evaluation.metrics.latency_ms / 1000).toFixed(2)}s
                          </span>
                          <span className="bg-[#FAF9F6] border border-[#E5E3DC] px-2 py-0.5 rounded-sm font-code text-[11px]">
                            ${selectedTrace.evaluation.metrics.cost_usd.toFixed(5)}
                          </span>
                        </div>
                      </div>

                      {/* Step Tree + Step Payload */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-[#FAF9F6] border border-[#E5E3DC] rounded-xl p-4">
                        <div className="md:col-span-5 space-y-1.5 border-b md:border-b-0 md:border-r border-[#E5E3DC] pb-3 md:pb-0 md:pr-3">
                          <div className="text-xs font-medium text-[#5C5A55] mb-2">
                            Execution steps
                          </div>
                          {selectedTrace.steps.map((step, index) => {
                            const isStepActive = activeStep?.id === step.id;
                            const dotColor =
                              step.status === 'error'
                                ? 'bg-[#B91C1C]'
                                : step.status === 'warning' || step.status === 'missing'
                                  ? 'bg-[#B45309]'
                                  : 'bg-[#15803D]';
                            return (
                              <button
                                key={step.id}
                                onClick={() => setSelectedStepId(step.id)}
                                className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                                  isStepActive
                                    ? 'bg-white border border-[#0A0A0A] font-medium text-[#111111]'
                                    : 'hover:bg-white text-[#5C5A55]'
                                }`}
                              >
                                <div className="flex items-center gap-2 truncate">
                                  <span className={`h-2 w-2 rounded-full shrink-0 ${dotColor}`} />
                                  <span className="truncate">
                                    {index + 1}. {step.title}
                                  </span>
                                </div>
                                <span className="font-code text-[10px] ml-2">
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
                                <span className="text-xs font-semibold text-[#111111]">
                                  {activeStep.title}
                                </span>
                                <span className="font-code text-[11px] text-[#5C5A55]">
                                  {activeStep.timestamp}
                                </span>
                              </div>
                              <pre className="whitespace-pre-wrap break-words rounded-lg border border-[#E5E3DC] bg-white p-3 font-code text-xs text-[#111111] max-h-44 overflow-y-auto">
                                {activeStep.content}
                              </pre>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Claim vs Reality */}
                      {selectedTrace.evaluation.evidence_chain.map((ev, i) => (
                        <div
                          key={i}
                          className={`grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border p-4 ${
                            ev.mismatch
                              ? 'border-[#FF6B78] bg-[#FEE2E2]/30'
                              : 'border-[#E5E3DC] bg-[#F2F7D6]/40'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-medium text-[#5C5A55]">
                              Agent claimed
                            </div>
                            <p className="mt-1 text-xs text-[#111111]">“{ev.claim}”</p>
                          </div>
                          <div>
                            <div className="text-xs font-medium text-[#5C5A55]">
                              Actual record
                            </div>
                            <p className="mt-1 font-code text-xs text-[#111111]">
                              {ev.reality}
                            </p>
                          </div>
                        </div>
                      ))}

                      {/* 4 Dimensions */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                            className="bg-[#FAF9F6] border border-[#E5E3DC] rounded-xl p-3.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-[#111111]">
                                {label}
                              </span>
                              <span
                                className={`text-xs font-semibold capitalize ${
                                  dim.status === 'pass'
                                    ? 'text-[#15803D]'
                                    : dim.status === 'uncertain'
                                      ? 'text-[#B45309]'
                                      : 'text-[#B91C1C]'
                                }`}
                              >
                                {dim.status}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[#5C5A55]">{dim.summary}</p>
                          </div>
                        ))}
                      </div>

                      {selectedTrace.evaluation.verdict !== 'solved' && (
                        <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-4 space-y-1.5">
                          <div className="text-xs font-semibold text-[#111111]">
                            Recommended fix
                          </div>
                          <p className="text-xs text-[#111111]">
                            {selectedTrace.evaluation.root_cause_fix.cause}
                          </p>
                          <ul className="space-y-1 text-xs text-[#5C5A55] list-disc pl-4">
                            {selectedTrace.evaluation.root_cause_fix.recommended_steps.map(
                              (step, idx) => (
                                <li key={idx}>{step}</li>
                              )
                            )}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Clay 3-Column Value Strip */}
            <section className="border-y border-[#E5E3DC] bg-[#F3F1EC]">
              <div className="max-w-6xl mx-auto px-0 lg:px-8">
                <div className="bg-white border-x border-[#E5E3DC] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E5E3DC]">
                  <article className="p-8 flex flex-col gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[#F3F1EC] border border-[#E5E3DC] flex items-center justify-center">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <rect x="3" y="9" width="18" height="2.5" rx="1.25" fill="#36C5F0" />
                        <rect x="3" y="13.5" width="18" height="2.5" rx="1.25" fill="#2EB67D" />
                        <rect x="9" y="3" width="2.5" height="18" rx="1.25" fill="#E01E5A" />
                        <rect x="13.5" y="3" width="2.5" height="18" rx="1.25" fill="#ECB22E" />
                      </svg>
                    </div>
                    <h3 className="font-display text-lg font-semibold">Observe to catch lies</h3>
                    <p className="text-xs text-[#5C5A55] leading-relaxed">
                      Cross-check every chatbot claim against actual tool error codes and database outcomes automatically.
                    </p>
                  </article>

                  <article className="p-8 flex flex-col gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[#F3F1EC] border border-[#E5E3DC] flex items-center justify-center">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <rect x="4" y="14" width="5" height="6" rx="1" fill="#F472B6" />
                        <rect x="9.5" y="10" width="5" height="10" rx="1" fill="#818CF8" />
                        <rect x="15" y="5" width="5" height="15" rx="1" fill="#38BDF8" />
                      </svg>
                    </div>
                    <h3 className="font-display text-lg font-semibold">Separate dimensions</h3>
                    <p className="text-xs text-[#5C5A55] leading-relaxed">
                      Inspect accuracy, task completion, role adherence, and tone individually instead of one unexplained score.
                    </p>
                  </article>

                  <article className="p-8 flex flex-col gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[#F3F1EC] border border-[#E5E3DC] flex items-center justify-center">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M5 7C5 5.34315 6.34315 4 8 4H17C18.6569 4 20 5.34315 20 7C20 8.65685 18.6569 10 17 10H8C6.34315 10 5 8.65685 5 7Z" fill="#0D9488" />
                        <path d="M4 12C4 10.3431 5.34315 9 7 9H16C17.6569 9 19 10.3431 19 12C19 13.6569 17.6569 15 16 15H7C5.34315 15 4 13.6569 4 12Z" fill="#2DD4BF" />
                        <path d="M6 17C6 15.3431 7.34315 14 9 14H18C19.6569 14 21 15.3431 21 17C21 18.6569 19.6569 20 18 20H9C7.34315 20 6 18.6569 6 17Z" fill="#0F766E" />
                      </svg>
                    </div>
                    <h3 className="font-display text-lg font-semibold">Abstain on missing logs</h3>
                    <p className="text-xs text-[#5C5A55] leading-relaxed">
                      When execution telemetry is unavailable, AgentScope marks Uncertain instead of fabricating confidence.
                    </p>
                  </article>
                </div>
              </div>
            </section>

            {/* Clay Testimonial / Visual Showcase Section using custom images */}
            <section className="py-12 px-6 bg-white">
              <div className="max-w-4xl mx-auto">
                <div className="grid grid-cols-2 rounded-full border border-[#E5E3DC] bg-[#F3F1EC] p-1 mb-6">
                  <button
                    onClick={() => setShowcaseTab('v1')}
                    className={`rounded-full py-2.5 text-sm font-medium transition ${
                      showcaseTab === 'v1'
                        ? 'bg-white text-[#111111] shadow-xs'
                        : 'text-[#5C5A55]'
                    }`}
                  >
                    Agent v1.0 (Unverified)
                  </button>
                  <button
                    onClick={() => setShowcaseTab('v2')}
                    className={`rounded-full py-2.5 text-sm font-medium transition ${
                      showcaseTab === 'v2'
                        ? 'bg-white text-[#111111] shadow-xs'
                        : 'text-[#5C5A55]'
                    }`}
                  >
                    Agent v2.0 (Tool-Grounded)
                  </button>
                </div>

                <div className="rounded-2xl border border-[#E5E3DC] bg-white p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center shadow-xs">
                  <div className="md:col-span-5 overflow-hidden rounded-xl border border-[#E5E3DC]">
                    <img
                      src={showcaseTab === 'v1' ? '/images/image_1.png' : '/images/image_2.png'}
                      alt={showcaseTab === 'v1' ? 'Agent v1.0 evaluation showcase' : 'Agent v2.0 evaluation showcase'}
                      className="w-full h-52 object-cover"
                    />
                  </div>
                  <div className="md:col-span-7 space-y-3">
                    <p className="text-lg font-medium text-[#111111] leading-snug">
                      {showcaseTab === 'v1'
                        ? '“Agent v1.0 sounded polite to every customer, yet quietly claimed refunds and address updates succeeded after 403 and 504 failures.”'
                        : '“After turning caught lies into regression tests, Agent v2.0 inspects every tool response first and verifies policy before replying.”'}
                    </p>
                    <div className="text-xs text-[#5C5A55]">
                      <strong className="text-[#111111] block">
                        {showcaseTab === 'v1' ? '25% Regression Pass Rate' : '100% Regression Pass Rate'}
                      </strong>
                      {workspace?.company_name || 'ABC Store'} Reliability Benchmark
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        ) : activeTab === 'compare' ? (
          <section className="max-w-6xl mx-auto px-6 py-10 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl border border-[#E5E3DC] bg-white p-5">
                <div className="text-xs text-[#5C5A55]">Agent v1.0</div>
                <div className="mt-1 font-display text-3xl font-semibold text-[#B91C1C]">
                  25% pass
                </div>
              </div>
              <div className="rounded-xl border-2 border-[#0A0A0A] bg-[#FAF9F6] p-5">
                <div className="text-xs text-[#3F520A] font-medium">Agent v2.0</div>
                <div className="mt-1 font-display text-3xl font-semibold text-[#15803D]">
                  100% pass
                </div>
              </div>
              <div className="rounded-xl border border-[#E5E3DC] bg-white p-5">
                <div className="text-xs text-[#5C5A55]">Regression tests</div>
                <div className="mt-1 font-display text-3xl font-semibold">
                  {regressionTests.length}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5E3DC] bg-white p-6">
              <h2 className="font-display text-lg font-semibold mb-4">
                Regression test suite
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E3DC] text-xs text-[#5C5A55]">
                      <th className="py-2.5 pr-4 font-medium">Scenario</th>
                      <th className="py-2.5 pr-4 font-medium">Rule checked</th>
                      <th className="py-2.5 pr-4 font-medium">v1.0</th>
                      <th className="py-2.5 font-medium">v2.0</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E3DC]">
                    {regressionTests.map((test) => (
                      <tr key={test.id}>
                        <td className="py-3 pr-4 font-medium text-[#111111]">{test.title}</td>
                        <td className="py-3 pr-4 text-xs text-[#5C5A55]">{test.rule_checked}</td>
                        <td className="py-3 pr-4 text-xs font-semibold text-[#B91C1C]">Fail</td>
                        <td className="py-3 text-xs font-semibold text-[#15803D]">Pass</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : (
          /* Setup & SDK Tab matching Clay Section 5 Dark CLI + Config */
          <section className="max-w-6xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-6 bg-[#141413] text-[#F5F5F4] rounded-2xl p-6 flex flex-col justify-between gap-6">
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
                  className="inline-flex items-center gap-1.5 bg-white/10 text-[#F5F5F4] px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-white/20"
                >
                  {copiedSdk ? <Check className="w-3.5 h-3.5 text-[#34D399]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedSdk ? 'Copied' : 'Copy snippet'}
                </button>
              </div>

              <pre className="font-code text-xs text-[#E0F2FE] overflow-x-auto leading-relaxed">
{`    _                    _   ____
   / \\   __ _  ___ _ __ | |_/ ___|  ___ ___  _ __   ___
  / _ \\ / _\` |/ _ \\ '_ \\| __\\___ \\ / __/ _ \\| '_ \\ / _ \\
 / ___ \\ (_| |  __/ | | | |_ ___) | (_| (_) | |_) |  __/
/_/   \\_\\__, |\\___|_| |_|\\__|____/ \\___\\___/| .__/ \\___|
        |___/                               |_|`}
              </pre>

              <pre className="bg-[#0A0A0A]/70 border border-[#5C5A55]/30 rounded-xl p-4 font-code text-[11px] text-[#F5F5F4] overflow-x-auto leading-relaxed">
                {PYTHON_SDK_SNIPPET}
              </pre>
            </div>

            <div className="lg:col-span-6 bg-[#FAF9F6] border border-[#E5E3DC] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-semibold">
                    Company Scenario & Policy
                  </h2>
                  <p className="text-xs text-[#5C5A55]">
                    Reconfigures both the Evaluator and Live Sandbox Chatbot
                  </p>
                </div>
                <a
                  href="/sandbox"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#E0F2FE] text-[#0369A1] px-3 py-1.5 text-xs font-medium"
                >
                  Open Chatbot
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C5A55] mb-1">
                  Company Name
                </label>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E3DC] bg-white px-3 py-2 text-sm focus:border-[#0A0A0A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C5A55] mb-1">
                  Policy Documents
                </label>
                <textarea
                  rows={5}
                  value={policyDocs}
                  onChange={(e) => setPolicyDocs(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E3DC] bg-white p-3 font-code text-xs focus:border-[#0A0A0A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C5A55] mb-1">
                  Expected Agent Behavior
                </label>
                <textarea
                  rows={4}
                  value={expectedBehavior}
                  onChange={(e) => setExpectedBehavior(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E3DC] bg-white p-3 font-code text-xs focus:border-[#0A0A0A] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-medium text-[#15803D]">
                  {configSaved ? 'Saved and synced with Sandbox!' : ''}
                </span>
                <button
                  onClick={handleSaveConfig}
                  disabled={savingConfig}
                  className="rounded-lg bg-[#0A0A0A] px-5 py-2 text-xs font-medium text-white hover:bg-[#2E2C29] disabled:opacity-60"
                >
                  {savingConfig ? 'Saving...' : 'Save & Sync Chatbot'}
                </button>
              </div>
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
