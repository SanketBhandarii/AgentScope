'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  InteractionTrace,
  RegressionTest,
  VerdictStatus,
  WorkspaceContext,
} from '@/types/agentScope';
import { VerdictBadge } from '@/components/VerdictBadge';
import { ClayTraceCanvas } from '@/components/ClayTraceCanvas';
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

export default function TracingStudioPage() {
  const [workspace, setWorkspace] = useState<WorkspaceContext | null>(null);
  const [traces, setTraces] = useState<InteractionTrace[]>([]);
  const [regressionTests, setRegressionTests] = useState<RegressionTest[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [selectedStepId, setSelectedStepId] = useState<string>('');
  const [verdictFilter, setVerdictFilter] = useState<VerdictStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'traces' | 'compare' | 'setup'>('traces');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isSimOpen, setIsSimOpen] = useState(false);
  const [backendError, setBackendError] = useState(false);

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
        const queryTab = params.get('tab');
        if (queryTab === 'compare' || queryTab === 'setup') {
          setActiveTab(queryTab);
        }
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
        setPolicyDocs(updated.policy_docs);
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
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-xs border-b border-[#E5E3DC]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center gap-2.5 text-[#111111]">
              <svg width="26" height="22" viewBox="0 0 26 22" fill="none" aria-hidden="true">
                <path d="M2 18C2 9.71573 6.92487 3 13 3C19.0751 3 24 9.71573 24 18" stroke="#F48FB1" strokeWidth="4.5" strokeLinecap="round" />
                <path d="M5.5 18C5.5 11.9249 8.85786 7 13 7C17.1421 7 20.5 11.9249 20.5 18" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" />
                <path d="M9 18C9 14.134 10.7909 11 13 11C15.2091 11 17 14.134 17 18" stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round" />
              </svg>
              <span className="font-display text-xl font-semibold tracking-tight">
                agentscope
              </span>
            </Link>

            <nav aria-label="Studio" className="flex items-center gap-6">
              {(
                [
                  ['traces', 'Traces'],
                  ['compare', 'v1 vs v2'],
                  ['setup', 'Policy & SDK'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setActiveTab(key)}
                  className={`cursor-pointer text-[14px] font-medium transition-colors ${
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
            <a
              href="/sandbox"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 bg-[#F0EEEB] text-[#171717] px-4 py-2 rounded-lg text-[13px] font-medium hover:bg-[#E5E3DC] transition-colors"
            >
              Open Live Chatbot
              <ArrowUpRight className="w-4 h-4" />
            </a>

            <button
              onClick={() => setIsSimOpen(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 bg-[#2F54EB] text-white px-4 py-2 rounded-lg text-[13px] font-medium hover:opacity-90 transition-opacity"
            >
              <Plus className="w-4 h-4" />
              Simulate
            </button>

            <button
              onClick={() => setIsUploadOpen(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 bg-[#0A0A0A] text-white px-4 py-2 rounded-lg text-[13px] font-medium hover:bg-[#2E2C29] transition-colors"
            >
              Upload trace
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 bg-[#FAF9F6]">
        {backendError ? (
          <div className="max-w-4xl mx-auto px-6 py-12">
            <div className="rounded-xl border border-[#FCA5A5] bg-white p-6 text-sm text-[#B91C1C]">
              FastAPI backend is not reachable on port 8000.
            </div>
          </div>
        ) : activeTab === 'traces' && selectedTrace ? (
          <div className="max-w-7xl mx-auto px-6 py-7">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Trace List */}
              <div className="lg:col-span-4 flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-[#5C5A55]" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search traces..."
                      className="w-full rounded-lg border border-[#E5E3DC] bg-white pl-9 pr-3 py-2.5 text-sm focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                  <select
                    value={verdictFilter}
                    onChange={(e) =>
                      setVerdictFilter(e.target.value as VerdictStatus | 'all')
                    }
                    className="cursor-pointer rounded-lg border border-[#E5E3DC] bg-white px-3 py-2.5 text-sm font-medium text-[#111111] focus:outline-none"
                  >
                    <option value="all">All ({traces.length})</option>
                    <option value="fake_success">Fake success</option>
                    <option value="failed">Failed</option>
                    <option value="uncertain">Uncertain</option>
                    <option value="solved">Solved</option>
                  </select>
                </div>

                <div className="space-y-3 max-h-[820px] overflow-y-auto pr-1">
                  {filteredTraces.map((trace) => {
                    const isSelected = trace.id === selectedTrace.id;
                    return (
                      <button
                        key={trace.id}
                        onClick={() => {
                          setSelectedId(trace.id);
                          setSelectedStepId('');
                        }}
                        className={`cursor-pointer w-full text-left rounded-xl p-4 transition-all ${
                          isSelected
                            ? 'bg-[#F3F1EC] shadow-md'
                            : 'bg-white shadow-xs hover:bg-[#FAF9F6] hover:shadow-sm'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="font-semibold text-[15px] text-[#111111] truncate">
                            {trace.title}
                          </span>
                          <VerdictBadge verdict={trace.evaluation.verdict} />
                        </div>
                        <p className="text-[13px] text-[#5C5A55] line-clamp-2">
                          {trace.evaluation.verdict_reason}
                        </p>
                        <div className="mt-2.5 text-xs text-[#5C5A55]">
                          {trace.id} · {trace.customer_name} · {trace.agent_version}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Workflow + Stamps + Help */}
              <div className="lg:col-span-8 space-y-6">
                {/* Main Execution Workflow Card (No dots, no Timeline tab) */}
                <div className="bg-white border border-[#E5E3DC] rounded-2xl overflow-hidden shadow-xs">
                  <div className="border-b border-[#E5E3DC] px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <h2 className="font-display text-lg font-semibold text-[#111111]">
                        {selectedTrace.title}
                      </h2>
                      <VerdictBadge verdict={selectedTrace.evaluation.verdict} size="md" />
                    </div>
                    <span className="text-xs text-[#5C5A55]">
                      Click any step box to inspect its full text
                    </span>
                  </div>

                  <div className="bg-[#FAF9F6]">
                    <ClayTraceCanvas
                      trace={selectedTrace}
                      selectedStepId={selectedStepId}
                      onSelectStep={(id) =>
                        setSelectedStepId((prev) => (prev === id ? '' : id))
                      }
                      showInlineDetail={true}
                    />
                  </div>
                </div>

                {/* Analysis & Actionable Help */}
                <div className="bg-white border border-[#E5E3DC] rounded-2xl p-6 space-y-5 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#E5E3DC]">
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-semibold text-[#111111]">
                        What happened & why
                      </h3>
                      <p className="text-sm text-[#5C5A55] mt-1">
                        {selectedTrace.evaluation.verdict_reason}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="bg-[#FAF9F6] border border-[#E5E3DC] px-3 py-1.5 rounded-lg font-code text-xs text-[#5C5A55]">
                        {(selectedTrace.evaluation.metrics.latency_ms / 1000).toFixed(2)}s
                      </span>
                      <span className="bg-[#FAF9F6] border border-[#E5E3DC] px-3 py-1.5 rounded-lg font-code text-xs text-[#5C5A55]">
                        ${selectedTrace.evaluation.metrics.cost_usd.toFixed(5)}
                      </span>
                      {selectedTrace.evaluation.verdict !== 'solved' && (
                        <button
                          onClick={() => handleTurnIntoTest(selectedTrace)}
                          disabled={Boolean(alreadyATest)}
                          className="cursor-pointer inline-flex items-center gap-1.5 bg-[#0A0A0A] text-white px-4 py-2 rounded-lg text-xs font-medium hover:bg-[#2E2C29] disabled:opacity-50"
                        >
                          {alreadyATest ? 'In test suite' : 'Turn failure into test'}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Claim vs Reality */}
                  {selectedTrace.evaluation.evidence_chain.map((ev, i) => (
                    <div
                      key={i}
                      className={`grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border p-4 ${
                        ev.mismatch
                          ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                          : 'border-[#BBF7D0] bg-[#F2F7D6]/60'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold text-[#5C5A55]">
                          Agent claimed
                        </div>
                        <p className="mt-1 text-sm font-medium text-[#111111]">
                          “{ev.claim}”
                        </p>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-[#5C5A55]">
                          Actual record
                        </div>
                        <p className="mt-1 font-code text-[13px] text-[#111111]">
                          {ev.reality}
                        </p>
                      </div>
                    </div>
                  ))}

                  {/* 4 Highlighted Cards with Big Animated Circular Top-Right Stamps */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {(
                      [
                        ['Answer accuracy', selectedTrace.evaluation.dimensions.answer_accuracy],
                        ['Task completion', selectedTrace.evaluation.dimensions.task_completion],
                        ['Role consistency', selectedTrace.evaluation.dimensions.role_consistency],
                        ['Communication', selectedTrace.evaluation.dimensions.communication],
                      ] as const
                    ).map(([label, dim]) => {
                      const isPass = dim.status === 'pass';
                      const isUncertain = dim.status === 'uncertain';
                      const cardStyle = isPass
                        ? 'bg-[#F2F7D6]/60 border-[#86EFAC]'
                        : isUncertain
                          ? 'bg-[#FFFBEB] border-[#FCD34D]'
                          : 'bg-[#FEF2F2] border-[#FCA5A5]';

                      const stampStyle = isPass
                        ? 'border-[#15803D] text-[#15803D] bg-white'
                        : isUncertain
                          ? 'border-[#B45309] text-[#B45309] bg-white'
                          : 'border-[#DC2626] text-[#DC2626] bg-white';

                      const stampText = isPass
                        ? 'PASS'
                        : isUncertain
                          ? 'NO LOG'
                          : 'FAIL';

                      return (
                        <div
                          key={`${selectedTrace.id}-${label}`}
                          className={`relative overflow-hidden rounded-xl border p-5 pr-24 min-h-[124px] shadow-xs ${cardStyle}`}
                        >
                          {/* Big Circular Animated Stamp in Top-Right Corner */}
                          <div
                            className={`animate-stamp absolute top-3 right-3 h-16 w-16 rounded-full border-4 border-double flex items-center justify-center shadow-sm pointer-events-none select-none ${stampStyle}`}
                          >
                            <span className="font-display text-[11px] font-bold tracking-widest">
                              {stampText}
                            </span>
                          </div>

                          <h4 className="text-base font-semibold text-[#111111]">
                            {label}
                          </h4>
                          <p className="mt-1.5 text-sm leading-relaxed text-[#2E2C29]">
                            {dim.summary}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Actionable Fix Guidance */}
                  {selectedTrace.evaluation.verdict !== 'solved' && (
                    <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-5 space-y-2">
                      <div className="text-sm font-semibold text-[#111111]">
                        How to fix this issue
                      </div>
                      <p className="text-sm text-[#2E2C29]">
                        {selectedTrace.evaluation.root_cause_fix.cause}
                      </p>
                      <ul className="space-y-1.5 text-sm text-[#5C5A55] list-disc pl-5">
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
          </div>
        ) : activeTab === 'compare' ? (
          <section className="max-w-6xl mx-auto px-6 py-10 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl border border-[#E5E3DC] bg-white p-5">
                <div className="text-sm text-[#5C5A55]">Agent v1.0</div>
                <div className="mt-1 font-display text-3xl font-semibold text-[#DC2626]">
                  25% pass
                </div>
              </div>
              <div className="rounded-xl border border-[#86EFAC] bg-[#F2F7D6]/50 p-5">
                <div className="text-sm text-[#15803D] font-medium">Agent v2.0</div>
                <div className="mt-1 font-display text-3xl font-semibold text-[#15803D]">
                  100% pass
                </div>
              </div>
              <div className="rounded-xl border border-[#E5E3DC] bg-white p-5">
                <div className="text-sm text-[#5C5A55]">Regression tests</div>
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
                      <th className="py-3 pr-4 font-medium">Scenario</th>
                      <th className="py-3 pr-4 font-medium">Rule checked</th>
                      <th className="py-3 pr-4 font-medium">v1.0</th>
                      <th className="py-3 font-medium">v2.0</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E3DC]">
                    {regressionTests.map((test) => (
                      <tr key={test.id}>
                        <td className="py-3.5 pr-4 font-medium text-[#111111]">{test.title}</td>
                        <td className="py-3.5 pr-4 text-sm text-[#5C5A55]">{test.rule_checked}</td>
                        <td className="py-3.5 pr-4 text-sm font-semibold text-[#DC2626]">Fail</td>
                        <td className="py-3.5 text-sm font-semibold text-[#15803D]">Pass</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : (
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
                  className="cursor-pointer inline-flex items-center gap-1.5 bg-white/10 text-[#F5F5F4] px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-white/20"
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

              <pre className="bg-[#0A0A0A]/70 border border-[#5C5A55]/30 rounded-xl p-4 font-code text-xs text-[#F5F5F4] overflow-x-auto leading-relaxed">
                {PYTHON_SDK_SNIPPET}
              </pre>
            </div>

            <div className="lg:col-span-6 bg-white border border-[#E5E3DC] rounded-2xl p-6 space-y-4">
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
                  className="w-full rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-3 py-2 text-sm focus:border-[#2F54EB] focus:outline-none"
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
                  className="w-full rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] p-3 font-code text-xs focus:border-[#2F54EB] focus:outline-none"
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
                  className="w-full rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] p-3 font-code text-xs focus:border-[#2F54EB] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-medium text-[#15803D]">
                  {configSaved ? 'Saved and synced with Sandbox!' : ''}
                </span>
                <button
                  onClick={handleSaveConfig}
                  disabled={savingConfig}
                  className="cursor-pointer rounded-lg bg-[#0A0A0A] px-5 py-2 text-xs font-medium text-white hover:bg-[#2E2C29] disabled:opacity-60"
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
