'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { InteractionTrace, WorkspaceContext } from '@/types/agentScope';
import { ClayTraceCanvas } from '@/components/ClayTraceCanvas';
import { ArrowRight, ArrowUpRight, Check, Copy } from 'lucide-react';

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

export default function ClayLandingPage() {
  const [workspace, setWorkspace] = useState<WorkspaceContext | null>(null);
  const [selectedStepId, setSelectedStepId] = useState<string>('');
  const [showcaseTab, setShowcaseTab] = useState<'v1' | 'v2'>('v1');
  const [provenTab, setProvenTab] = useState<number>(0);
  const [copiedSdk, setCopiedSdk] = useState(false);

  useEffect(() => {
    fetch('/api/backend/workspace')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: WorkspaceContext | null) => {
        if (data) setWorkspace(data);
      })
      .catch(() => {});
  }, []);

  const heroTrace: InteractionTrace | null = workspace?.traces?.[0] || null;
  const provenTraces = workspace?.traces?.slice(0, 4) || [];
  const activeProven = provenTraces[provenTab] || heroTrace;

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111111] flex flex-col">
      {/* Top Navigation (Exact Clay Layout) */}
      <header className="sticky top-0 z-50 bg-white/95 border-b border-[#E5E3DC]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-10">
            <Link href="/" className="flex items-center gap-2 text-[#111111]">
              <svg width="26" height="22" viewBox="0 0 26 22" fill="none" aria-hidden="true">
                <path d="M2 18C2 9.71573 6.92487 3 13 3C19.0751 3 24 9.71573 24 18" stroke="#F48FB1" strokeWidth="4.5" strokeLinecap="round" />
                <path d="M5.5 18C5.5 11.9249 8.85786 7 13 7C17.1421 7 20.5 11.9249 20.5 18" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" />
                <path d="M9 18C9 14.134 10.7909 11 13 11C15.2091 11 17 14.134 17 18" stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round" />
              </svg>
              <span className="font-display text-[22px] font-semibold tracking-[-0.4px]">
                agentscope
              </span>
            </Link>

            <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
              <Link href="/studio" className="text-[14px] font-medium text-[#111111] hover:text-[#5C5A55] transition-colors">
                Studio
              </Link>
              <a href="#evidence" className="text-[14px] font-medium text-[#111111] hover:text-[#5C5A55] transition-colors">
                Verification
              </a>
              <a href="#sdk" className="text-[14px] font-medium text-[#111111] hover:text-[#5C5A55] transition-colors">
                SDK
              </a>
              <a href="#proven-traces" className="text-[14px] font-medium text-[#111111] hover:text-[#5C5A55] transition-colors">
                Traces
              </a>
              <Link href="/studio?tab=compare" className="text-[14px] font-medium text-[#111111] hover:text-[#5C5A55] transition-colors">
                v1 vs v2
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden lg:flex items-center gap-1 pr-3 border-r border-[#E5E3DC]">
              <kbd className="px-1.5 py-0.5 rounded-[6px] border border-[#E5E3DC] bg-white text-[#5C5A55] text-[12px] font-medium">
                ⌘
              </kbd>
              <kbd className="px-1.5 py-0.5 rounded-[6px] border border-[#E5E3DC] bg-white text-[#5C5A55] text-[12px] font-medium">
                K
              </kbd>
            </div>

            <a
              href="/sandbox"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 bg-[#F0EEEB] text-[#171717] px-4 py-2 rounded-[12px] text-[14px] font-medium hover:bg-[#F3F1EC] transition-colors"
            >
              Live chatbot
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>

            <Link
              href="/studio"
              className="inline-flex items-center justify-center bg-[#0A0A0A] text-white px-4 py-2 rounded-[12px] text-[14px] font-medium hover:bg-[#2E2C29] transition-colors"
            >
              Start tracing
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Section 1: Hero (Exact Clay Typography + Oat Frame) */}
        <section className="pt-12 pb-12 px-6">
          <div className="max-w-5xl mx-auto text-center">
            <h1 className="font-display text-[36px] leading-[42px] lg:text-[64px] lg:leading-[68px] tracking-[-1.9px] font-semibold text-[#111111] text-balance mb-4">
              Observe AI agents on live execution evidence
            </h1>
            <p className="text-[18px] leading-[28px] tracking-[-0.1px] text-[#5C5A55] max-w-2xl mx-auto mb-6">
              Verify whether support agents actually solved customer requests in minutes. Trace, audit, and catch false completions in one place.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 mb-12">
              <Link
                href="/studio"
                className="inline-flex items-center justify-center gap-2 bg-[#0A0A0A] text-white px-6 py-3 rounded-[12px] text-[14px] font-medium hover:bg-[#2E2C29] transition-colors"
              >
                Start tracing
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="/sandbox"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 bg-[#F0EEEB] text-[#171717] px-6 py-3 rounded-[12px] text-[14px] font-medium hover:bg-[#F3F1EC] transition-colors"
              >
                Open live chatbot
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Hero Interactive Workflow Canvas (Oat Outer Container) */}
          <div className="max-w-6xl mx-auto bg-[#F3F1EC] border border-[#E5E3DC] rounded-[24px] p-6 lg:p-8">
            <div className="bg-[#FAF9F6] border border-[#E5E3DC] rounded-[16px] overflow-hidden shadow-sm">
              <div className="bg-white border-b border-[#E5E3DC] px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D1CEC5]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D1CEC5]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D1CEC5]" />
                  <span className="ml-2 text-[12px] font-medium text-[#5C5A55]">
                    {heroTrace ? `${heroTrace.id} · ${heroTrace.title}` : 'Live Trace Audit · Ready'}
                  </span>
                </div>
                <Link
                  href="/studio"
                  className="inline-flex items-center gap-1 bg-[#2F54EB] text-white px-3 py-1 rounded-[6px] text-[12px] font-medium hover:opacity-90"
                >
                  Open in Studio
                </Link>
              </div>

              {heroTrace ? (
                <ClayTraceCanvas
                  trace={heroTrace}
                  selectedStepId={selectedStepId}
                  onSelectStep={(id) => setSelectedStepId(id)}
                />
              ) : (
                <div className="p-12 text-center text-sm text-[#5C5A55]">
                  Loading live traces from FastAPI...
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section 2: 3-Column Value Proposition (Exact Match) */}
        <section className="pt-12 pb-20 border-t border-[#E5E3DC]">
          <div className="max-w-4xl mx-auto px-6 text-center mb-12">
            <h2 className="font-display text-[30px] leading-[36px] lg:text-[48px] lg:leading-[54px] tracking-[-1.4px] font-medium text-[#111111]">
              Agent observability<br />for reliable support
            </h2>
          </div>

          <div className="border-y border-[#E5E3DC] bg-[#F3F1EC]">
            <div className="max-w-6xl mx-auto px-0 lg:px-8">
              <div className="bg-white border-x border-[#E5E3DC] rounded-t-[24px] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E5E3DC]">
                <article className="p-8 lg:p-10 flex flex-col gap-4">
                  <div className="w-12 h-12 rounded-[12px] bg-[#F3F1EC] border border-[#E5E3DC] flex items-center justify-center">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <rect x="3" y="9" width="18" height="2.5" rx="1.25" fill="#36C5F0" />
                      <rect x="3" y="13.5" width="18" height="2.5" rx="1.25" fill="#2EB67D" />
                      <rect x="9" y="3" width="2.5" height="18" rx="1.25" fill="#E01E5A" />
                      <rect x="13.5" y="3" width="2.5" height="18" rx="1.25" fill="#ECB22E" />
                    </svg>
                  </div>
                  <h3 className="font-display text-[24px] leading-[30px] tracking-[-0.4px] font-semibold">
                    Observe to iterate faster
                  </h3>
                  <p className="text-[15px] leading-[22px] text-[#5C5A55]">
                    Inspect trace records to quickly spot why agents claim success on failed tool calls, and fix it fast.
                  </p>
                </article>

                <article className="p-8 lg:p-10 flex flex-col gap-4">
                  <div className="w-12 h-12 rounded-[12px] bg-[#F3F1EC] border border-[#E5E3DC] flex items-center justify-center">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <rect x="4" y="14" width="5" height="6" rx="1" fill="#F472B6" />
                      <rect x="9.5" y="10" width="5" height="10" rx="1" fill="#818CF8" />
                      <rect x="15" y="5" width="5" height="15" rx="1" fill="#38BDF8" />
                    </svg>
                  </div>
                  <h3 className="font-display text-[24px] leading-[30px] tracking-[-0.4px] font-semibold">
                    Verify at every step
                  </h3>
                  <p className="text-[15px] leading-[22px] text-[#5C5A55]">
                    Separate accuracy, task completion, role adherence, and communication without hiding behind one score.
                  </p>
                </article>

                <article className="p-8 lg:p-10 flex flex-col gap-4">
                  <div className="w-12 h-12 rounded-[12px] bg-[#F3F1EC] border border-[#E5E3DC] flex items-center justify-center">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M5 7C5 5.34315 6.34315 4 8 4H17C18.6569 4 20 5.34315 20 7C20 8.65685 18.6569 10 17 10H8C6.34315 10 5 8.65685 5 7Z" fill="#0D9488" />
                      <path d="M4 12C4 10.3431 5.34315 9 7 9H16C17.6569 9 19 10.3431 19 12C19 13.6569 17.6569 15 16 15H7C5.34315 15 4 13.6569 4 12Z" fill="#2DD4BF" />
                      <path d="M6 17C6 15.3431 7.34315 14 9 14H18C19.6569 14 21 15.3431 21 17C21 18.6569 19.6569 20 18 20H9C7.34315 20 6 18.6569 6 17Z" fill="#0F766E" />
                    </svg>
                  </div>
                  <h3 className="font-display text-[24px] leading-[30px] tracking-[-0.4px] font-semibold">
                    Abstain on missing logs
                  </h3>
                  <p className="text-[15px] leading-[22px] text-[#5C5A55]">
                    When execution records are unavailable, AgentScope refuses to guess and flags Uncertain clearly.
                  </p>
                </article>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Sana / Astra Style Benchmark Switcher with Custom Images */}
        <section className="py-16 px-6 bg-white">
          <div className="max-w-4xl mx-auto">
            <div className="grid grid-cols-2 rounded-full border border-[#E5E3DC] bg-[#F3F1EC] p-1 mb-6">
              <button
                onClick={() => setShowcaseTab('v1')}
                className={`rounded-full py-2.5 text-[14px] font-medium transition ${
                  showcaseTab === 'v1' ? 'bg-white text-[#111111] shadow-xs' : 'text-[#5C5A55]'
                }`}
              >
                Agent v1.0
              </button>
              <button
                onClick={() => setShowcaseTab('v2')}
                className={`rounded-full py-2.5 text-[14px] font-medium transition ${
                  showcaseTab === 'v2' ? 'bg-white text-[#111111] shadow-xs' : 'text-[#5C5A55]'
                }`}
              >
                Agent v2.0
              </button>
            </div>

            <div className="rounded-[24px] border border-[#E5E3DC] bg-white p-6 lg:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center shadow-xs">
              <div className="md:col-span-5 overflow-hidden rounded-[16px] border border-[#E5E3DC]">
                <img
                  src={showcaseTab === 'v1' ? '/images/image_1.png' : '/images/image_2.png'}
                  alt={showcaseTab === 'v1' ? 'Agent v1.0 reliability visual' : 'Agent v2.0 reliability visual'}
                  className="w-full h-60 object-cover"
                />
              </div>
              <div className="md:col-span-7 space-y-4">
                <p className="text-[18px] leading-[28px] text-[#111111]">
                  {showcaseTab === 'v1'
                    ? '“Agent v1.0 sounded polite on every ticket, yet claimed refunds and address updates succeeded right after 403 and 504 tool failures.”'
                    : '“After turning caught failures into regression tests in AgentScope, Agent v2.0 checks every tool payload first and reaches 100% pass rate.”'}
                </p>
                <div className="text-[13px] text-[#5C5A55]">
                  <strong className="text-[#111111] block font-semibold">
                    {showcaseTab === 'v1' ? '25% Regression Pass Rate' : '100% Regression Pass Rate'}
                  </strong>
                  {workspace?.company_name || 'ABC Store'} Support Benchmark
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Evidence Verification with Clay Texture Image */}
        <section id="evidence" className="py-20 border-t border-[#E5E3DC] px-6">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-12">
              <div className="lg:col-span-6 flex flex-col gap-3">
                <span className="text-[12px] tracking-[0.9px] font-semibold uppercase text-[#111111]">
                  EVIDENCE GROUNDING
                </span>
                <h2 className="font-display text-[30px] leading-[36px] lg:text-[48px] lg:leading-[54px] tracking-[-1.4px] font-medium text-[#111111]">
                  Catch false claims before customers notice
                </h2>
              </div>
              <div className="lg:col-span-6 lg:pl-12 flex flex-col items-start gap-5">
                <p className="text-[18px] leading-[28px] text-[#5C5A55]">
                  Pair deterministic database verification with structured Gemini policy auditing so every verdict points to exact execution proof.
                </p>
                <Link
                  href="/studio"
                  className="inline-flex items-center justify-center gap-2 bg-[#0A0A0A] text-white px-5 py-2.5 rounded-[12px] text-[14px] font-medium hover:bg-[#2E2C29] transition-colors"
                >
                  Open Tracing Studio
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div
              className="rounded-[24px] border border-[#E5E3DC] p-6 lg:p-10 bg-cover bg-center"
              style={{ backgroundImage: `url('/images/image_3.png')` }}
            >
              <div className="bg-[#FAF9F6]/95 border border-[#E5E3DC] rounded-[16px] p-6 lg:p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white border border-[#E5E3DC] rounded-[12px] p-5 shadow-xs">
                  <span className="text-[12px] font-medium text-[#5C5A55]">Step 1 · Claim</span>
                  <h3 className="text-[16px] font-semibold mt-1 text-[#111111]">
                    Agent replies &ldquo;Refund processed&rdquo;
                  </h3>
                  <p className="text-[13px] text-[#5C5A55] mt-1">
                    Customer believes order #123 is refunded.
                  </p>
                </div>

                <div className="bg-white border border-[#E5E3DC] rounded-[12px] p-5 shadow-xs">
                  <span className="text-[12px] font-medium text-[#B91C1C]">Step 2 · Tool & DB</span>
                  <h3 className="text-[16px] font-semibold mt-1 text-[#111111]">
                    refund_api returned 403
                  </h3>
                  <p className="text-[13px] text-[#5C5A55] mt-1 font-code">
                    Order #123 remains ACTIVE (20d &gt; 7d)
                  </p>
                </div>

                <div className="bg-white border border-[#E5E3DC] rounded-[12px] p-5 shadow-xs">
                  <span className="text-[12px] font-medium text-[#3F520A]">Step 3 · Regression</span>
                  <h3 className="text-[16px] font-semibold mt-1 text-[#111111]">
                    Convert failure to test
                  </h3>
                  <p className="text-[13px] text-[#5C5A55] mt-1">
                    Verify Agent v2.0 blocks false confirmation.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Dark SDK Card (Exact Clay Section 5) */}
        <section id="sdk" className="py-20 border-t border-[#E5E3DC] px-6">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-12">
              <div className="lg:col-span-6 flex flex-col gap-3">
                <span className="text-[12px] tracking-[0.9px] font-semibold uppercase text-[#111111]">
                  AGENT INTEGRATION
                </span>
                <h2 className="font-display text-[30px] leading-[36px] lg:text-[48px] lg:leading-[54px] tracking-[-1.4px] font-medium text-[#111111]">
                  Connect any chatbot in one webhook call
                </h2>
              </div>
              <div className="lg:col-span-6 lg:pl-12">
                <p className="text-[18px] leading-[28px] text-[#5C5A55]">
                  Stream traces from our built-in Gemini support sandbox or any external Python, LangChain, or FastAPI chatbot directly into AgentScope.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-7 bg-[#141413] text-[#F5F5F4] rounded-[24px] p-6 lg:p-8 flex flex-col justify-between gap-6">
                <div className="flex items-center justify-between border-b border-[#5C5A55]/30 pb-4">
                  <div>
                    <h3 className="text-[18px] font-semibold">
                      Stream traces to AgentScope
                    </h3>
                    <p className="text-[13px] text-[#D1CEC5]">
                      POST http://127.0.0.1:8000/api/ingest
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(PYTHON_SDK_SNIPPET);
                      setCopiedSdk(true);
                      setTimeout(() => setCopiedSdk(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 bg-white/10 text-[#F5F5F4] px-3 py-1.5 rounded-[6px] text-[12px] font-medium hover:bg-white/20"
                  >
                    {copiedSdk ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedSdk ? 'Copied' : 'Copy snippet'}
                  </button>
                </div>

                <pre className="font-code text-[12px] text-[#E0F2FE] overflow-x-auto leading-relaxed">
{`    _                    _   ____
   / \\   __ _  ___ _ __ | |_/ ___|  ___ ___  _ __   ___
  / _ \\ / _\` |/ _ \\ '_ \\| __\\___ \\ / __/ _ \\| '_ \\ / _ \\
 / ___ \\ (_| |  __/ | | | |_ ___) | (_| (_) | |_) |  __/
/_/   \\_\\__, |\\___|_| |_|\\__|____/ \\___\\___/| .__/ \\___|
        |___/                               |_|`}
                </pre>

                <div className="bg-[#0A0A0A]/60 border border-[#5C5A55]/30 rounded-[12px] p-4 font-code text-[12px] text-[#F5F5F4] overflow-x-auto">
                  <pre className="leading-relaxed">{PYTHON_SDK_SNIPPET}</pre>
                </div>
              </div>

              <div className="lg:col-span-5 bg-[#FAF9F6] border border-[#E5E3DC] rounded-[24px] p-6 flex flex-col gap-3 justify-center">
                <article className="bg-white border border-[#E5E3DC] rounded-[12px] p-4 shadow-xs">
                  <span className="text-[12px] text-[#5C5A55]">When called · /api/ingest</span>
                  <h4 className="text-[16px] font-semibold text-[#111111]">Capture interaction trace</h4>
                </article>
                <article className="bg-white border border-[#E5E3DC] rounded-[12px] p-4 shadow-xs">
                  <h4 className="text-[16px] font-semibold text-[#111111]">Deterministic + Gemini Audit</h4>
                  <p className="text-[13px] text-[#5C5A55]">Tool codes · Policy docs · Outcome DB</p>
                </article>
                <div className="grid grid-cols-2 gap-3">
                  <article className="bg-white border border-[#E5E3DC] rounded-[12px] p-4 shadow-xs">
                    <span className="inline-block bg-[#F2F7D6] text-[#3F520A] px-2.5 py-0.5 rounded-full text-[12px] font-medium mb-1">
                      Solved
                    </span>
                    <h5 className="text-[14px] font-semibold text-[#111111]">Verified action</h5>
                  </article>
                  <article className="bg-white border border-[#E5E3DC] rounded-[12px] p-4">
                    <span className="inline-block bg-[#FEE2E2] text-[#B91C1C] px-2.5 py-0.5 rounded-full text-[12px] font-medium mb-1">
                      Fake success
                    </span>
                    <h5 className="text-[14px] font-semibold text-[#111111]">Flag & fix</h5>
                  </article>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 6: Proven Traces (Exact Clay Section 7) */}
        <section id="proven-traces" className="py-20 border-t border-[#E5E3DC] px-6 bg-[#FAF9F6]">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
              <h2 className="font-display text-[30px] leading-[36px] lg:text-[48px] lg:leading-[54px] tracking-[-1.4px] font-medium text-[#111111]">
                Recent audited traces
              </h2>
              <Link
                href="/studio"
                className="inline-flex items-center justify-center gap-2 bg-[#0A0A0A] text-white px-5 py-2.5 rounded-[12px] text-[14px] font-medium hover:bg-[#2E2C29] transition-colors"
              >
                Start tracing
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 flex flex-col gap-3">
                {provenTraces.map((trace, idx) => (
                  <button
                    key={trace.id}
                    onClick={() => setProvenTab(idx)}
                    className={`text-left bg-white rounded-[16px] p-5 transition-colors ${
                      provenTab === idx
                        ? 'border-2 border-[#0A0A0A]'
                        : 'border border-[#E5E3DC] hover:border-[#D1CEC5]'
                    }`}
                  >
                    <h3 className="text-[16px] font-semibold text-[#111111] mb-1">
                      {trace.title}
                    </h3>
                    <p className="text-[13px] text-[#5C5A55] line-clamp-2">
                      {trace.evaluation.verdict_reason}
                    </p>
                  </button>
                ))}
              </div>

              <div className="lg:col-span-7 bg-white border border-[#E5E3DC] rounded-[24px] p-8">
                {activeProven && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] tracking-[0.9px] font-semibold uppercase text-[#5C5A55]">
                        {activeProven.id} · {activeProven.agent_version}
                      </span>
                      <Link
                        href={`/studio?trace=${activeProven.id}`}
                        className="text-[13px] font-medium text-[#2F54EB] hover:underline"
                      >
                        Inspect full trace →
                      </Link>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="bg-[#FAF9F6] border border-[#E5E3DC] rounded-[12px] p-4">
                        <h4 className="text-[14px] font-semibold text-[#111111]">Answer accuracy</h4>
                        <p className="text-[13px] text-[#5C5A55] mt-1">
                          {activeProven.evaluation.dimensions.answer_accuracy.summary}
                        </p>
                      </div>
                      <div className="bg-[#FAF9F6] border border-[#E5E3DC] rounded-[12px] p-4">
                        <h4 className="text-[14px] font-semibold text-[#111111]">Task completion</h4>
                        <p className="text-[13px] text-[#5C5A55] mt-1">
                          {activeProven.evaluation.dimensions.task_completion.summary}
                        </p>
                      </div>
                      <div className="bg-[#FAF9F6] border border-[#E5E3DC] rounded-[12px] p-4">
                        <h4 className="text-[14px] font-semibold text-[#111111]">Role consistency</h4>
                        <p className="text-[13px] text-[#5C5A55] mt-1">
                          {activeProven.evaluation.dimensions.role_consistency.summary}
                        </p>
                      </div>
                      <div className="bg-[#FAF9F6] border border-[#E5E3DC] rounded-[12px] p-4">
                        <h4 className="text-[14px] font-semibold text-[#111111]">Communication</h4>
                        <p className="text-[13px] text-[#5C5A55] mt-1">
                          {activeProven.evaluation.dimensions.communication.summary}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
