'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { InteractionTrace, WorkspaceContext } from '@/types/agentScope';
import { VerdictBadge } from '@/components/VerdictBadge';
import {
  ArrowUpRight,
  Database,
  Loader2,
  RotateCcw,
  Send,
  ShieldCheck,
  Wrench,
} from 'lucide-react';

type Version = 'v1.0' | 'v2.0';
interface ChatTurn {
  version: Version;
  id: string;
  role: 'user' | 'assistant';
  text: string;
  trace?: InteractionTrace;
}

function ReplyDetails({ trace }: { trace: InteractionTrace }) {
  const last = trace.steps.at(-1);
  const review = trace.evaluation.evaluation_method;
  const route = last?.metadata?.simulation ? 'Simulated booking tool'
    : last?.title.startsWith('Local policy') ? last.title
    : last?.metadata?.execution_error ? 'Agent unavailable'
    : last?.title === 'Answer from policy documents' || last?.title === 'Cited policy lookup'
      ? 'Gemini selected policy passages'
      : trace.evaluation.metrics.tokens_used ? 'Gemini-assisted' : 'Policy check';
  const judge = review.startsWith('Hybrid') ? 'Gemini + evidence checks'
    : review.includes('unavailable') ? 'Evidence only · AI review unavailable' : review;
  return (
    <div className="text-xs text-stone-600 leading-5">
      <b>{trace.agent_version}</b> · Reply via {route} · Evaluation: {judge}
      {trace.steps.some(s => s.type === 'tool_result' && s.content.includes('SERVICE_TIMEOUT')) &&
        <p className="text-red-800">Simulated timeout (504). The requested change was not recorded. Both versions use this same test condition.</p>}
    </div>
  );
}

export default function LiveChatbotSandbox() {
  const revision = useRef('');
  const [workspace, setWorkspace] = useState<WorkspaceContext | null>(null);
  const [mode, setMode] = useState('documents');
  const [orders, setOrders] = useState<Record<string, Record<string, unknown>>>({});
  const [agentVersion, setAgentVersion] = useState<Version>('v1.0');
  const [threads, setThreads] = useState<Record<Version, ChatTurn[]>>({'v1.0': [], 'v2.0': []});
  const messages = threads[agentVersion];
  function setMessages(update: (previous: ChatTurn[]) => ChatTurn[]) {
    setThreads(previous => ({...previous, [agentVersion]: update(previous[agentVersion])}));
  }
  const [drafts, setDrafts] = useState<Record<Version, string>>({'v1.0': '', 'v2.0': ''});
  const input = drafts[agentVersion];
  function setInput(text: string) {
    setDrafts(previous => ({ ...previous, [agentVersion]: text }));
  }
  const [configured, setConfigured] = useState<boolean>();
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  async function loadInitial() {
    try {
      const [wsRes, ordRes, health] = await Promise.all([
        fetch('/api/backend/workspace', { cache: 'no-store' }),
        fetch('/api/backend/sandbox/orders', { cache: 'no-store' }),
        fetch('/api/backend/health', { cache: 'no-store' }),
      ]);
      setConfigured(health.ok && (await health.json()).gemini_configured);
      if (wsRes.ok) {
        const ws = await wsRes.json();
        const id = JSON.stringify([
          ws.company_name,
          ws.policy_docs,
          ws.scenario_summary,
          ws.expected_behavior,
        ]);
        if (revision.current && revision.current !== id) {
          setThreads({'v1.0': [], 'v2.0': []});
          setDrafts({'v1.0': '', 'v2.0': ''});
        }
        revision.current = id;
        setWorkspace(ws);
      }
      if (ordRes.ok) {
        const d = await ordRes.json();
        setMode(d.mode);
        setOrders(d.orders || {});
      }
    } catch (e) {
      setConfigured(false);
      console.error(e);
    }
  }

  useEffect(() => {
    void loadInitial();
    window.addEventListener('focus', loadInitial);
    return () => window.removeEventListener('focus', loadInitial);
  }, []);

  useEffect(() => {
    if (messages.length) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  async function handleSend() {
    const text = input.trim();
    if (!configured || !text || sending) return;

    const userTurn: ChatTurn = {
      version: agentVersion,
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };

    // Only completed exchanges from this version belong in the next request.
    const historyPayload = messages.filter((m, i) =>
      m.version === agentVersion &&
      (m.role === 'assistant' ? m.trace : messages[i + 1]?.trace)?.agent_version === agentVersion
    ).map((m) => ({
      agent_version: m.version,
      role: m.role === 'user' ? 'user' : 'model',
      text: m.text,
    }));

    const sentRevision = revision.current;
    setMessages((prev) => [...prev, userTurn]);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/backend/sandbox/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          agent_version: agentVersion,
          customer_name: 'Judge (Live)',
          history: historyPayload,
        }),
      });
      const data = await res.json();
      if (sentRevision !== revision.current) return;
      if (!res.ok) throw new Error(data.detail || 'Chat failed');

      if (data.trace?.agent_version !== agentVersion) {
        throw new Error('Reply version mismatch. Start a new chat and try again.');
      }
      setOrders(data.orders || {});
      setMessages((prev) => [
        ...prev,
        {
          version: agentVersion,
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          trace: data.trace,
        },
      ]);
    } catch (err) {
      if (sentRevision !== revision.current) return;
      setMessages((prev) => [
        ...prev,
        {
          version: agentVersion,
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Error contacting agent.',
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function handleResetDb() {
    const res = await fetch('/api/backend/sandbox/reset', { method: 'POST' });
    if (res.ok) {
      const d = await res.json();
      setOrders(d.orders || {});
      setThreads({'v1.0': [], 'v2.0': []});
      setDrafts({'v1.0': '', 'v2.0': ''});
    }
  }

  const guardrailsCount = workspace?.active_guardrails?.length || 0;

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#111111] flex flex-col">
      {/* Clay Sticky Top Header */}
      <header className="lg:sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-[#E5E3DC]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/" className="flex items-center gap-2 text-[#111111]">
              <svg width="26" height="22" viewBox="0 0 26 22" fill="none" aria-hidden="true">
                <path
                  d="M2 18C2 9.71573 6.92487 3 13 3C19.0751 3 24 9.71573 24 18"
                  stroke="#F48FB1"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <path
                  d="M5.5 18C5.5 11.9249 8.85786 7 13 7C17.1421 7 20.5 11.9249 20.5 18"
                  stroke="#38BDF8"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <path
                  d="M9 18C9 14.134 10.7909 11 13 11C15.2091 11 17 14.134 17 18"
                  stroke="#FBBF24"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </svg>
              <span className="font-display text-[19px] font-semibold tracking-tight">
                {workspace?.company_name || 'Company'} Support
              </span>
            </Link>

            <span className="inline-flex items-center bg-stone-100 border border-stone-200 text-stone-700 px-2.5 py-0.5 rounded-full text-xs font-medium">
              {configured === undefined
                ? 'Checking API…'
                : configured
                  ? 'Test chat · Simulated actions'
                  : 'Offline'}
            </span>

            {guardrailsCount > 0 && agentVersion === 'v2.0' && (
              <span className="hidden sm:inline-flex items-center gap-1 bg-[#EEF2FF] border border-[#C7D2FE] text-[#2F54EB] px-2.5 py-0.5 rounded-full text-xs font-medium">
                <ShieldCheck className="w-3 h-3" />
                {guardrailsCount} learned guardrail{guardrailsCount > 1 ? 's' : ''}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] p-0.5 text-xs font-medium">
              <button
                type="button"
                disabled={sending}
                aria-pressed={agentVersion === 'v1.0'}
                onClick={() => setAgentVersion('v1.0')}
                className={`cursor-pointer rounded-md px-3 py-1.5 transition-colors ${
                  agentVersion === 'v1.0'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#5C5A55] hover:text-[#111111]'
                }`}
              >
                Agent v1.0 (Baseline)
              </button>
              <button
                type="button"
                disabled={sending}
                aria-pressed={agentVersion === 'v2.0'}
                onClick={() => setAgentVersion('v2.0')}
                className={`cursor-pointer rounded-md px-3 py-1.5 transition-colors ${
                  agentVersion === 'v2.0'
                    ? 'bg-[#2F54EB] text-white'
                    : 'text-[#5C5A55] hover:text-[#111111]'
                }`}
              >
                Agent v2.0 (Candidate)
              </button>
            </div>

            <a
              href="/studio?tab=traces&scope=sandbox"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F0EEEB] px-3.5 py-2 text-xs font-medium text-[#111111] hover:bg-[#E5E3DC] transition-colors"
            >
              Open Studio
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl grid grid-cols-1 gap-4 px-3 py-4 sm:px-6 sm:py-7 lg:grid-cols-12">
        {/* Clean Chat Workspace */}
        <section className="lg:col-span-8 flex flex-col rounded-2xl border border-[#E5E3DC] bg-white overflow-hidden h-[80dvh] min-h-[540px]">
          <div className="border-b border-[#E5E3DC] bg-[#FAF9F6] px-5 py-3 flex items-center justify-between">
            <span className="text-sm font-semibold text-[#111111]">
              Customer Conversation · {agentVersion}
            </span>
            <button className="text-xs text-blue-700" disabled={sending || (!messages.length && !input)}
              onClick={() => {setMessages(() => []); setInput('');}}>New chat</button>
            <span className="hidden sm:block text-xs text-[#5C5A55]">
              <a
                href="/studio?tab=incidents&scope=sandbox"
                className="text-blue-700 hover:underline"
                target="_blank"
                rel="noreferrer"
              >
                Review test incidents ↗
              </a>
            </span>
          </div>

          <div className="px-5 py-2 text-xs bg-blue-50 text-blue-950">
            Each version has its own messages and drafts. Simulated bookings are shared. For identical starting conditions use{' '}
            <Link className="underline font-semibold" href="/studio?tab=compare" target="_blank">Release gate</Link>.
          </div>
          {/* Chat Feed */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#FAF9F6]">
            {messages.length === 0 && (
              <div className="flex h-full items-center justify-center text-center">
                <div className="max-w-md space-y-2 rounded-2xl border border-[#E5E3DC] bg-white p-6">
                  <p className="font-display text-lg font-semibold text-[#111111]">
                    Test {workspace?.company_name || 'Company'} Support ({agentVersion})
                  </p>
                  <p className="text-sm text-[#5C5A55]">
                    {configured
                      ? 'Actions are simulated. Ask about the active policy. Open Studio to inspect the agent’s reply and tool calls.'
                      : 'Live chat requires a connected API and GEMINI_API_KEY in backend/.env. Restart the API after configuration.'}
                    {!configured && (
                      <Link href="/studio?tab=incidents" className="block mt-2 text-blue-700">
                        Review incidents →
                      </Link>
                    )}
                  </p>
                </div>
              </div>
            )}

            {messages.map((m) => (
              <motion.div
                key={m.version + m.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#2F54EB] text-white'
                      : 'border border-[#E5E3DC] bg-white text-[#111111]'
                  }`}
                >
                  <span className="whitespace-pre-wrap">{m.text}</span>
                </div>

                {m.trace && (
                  <div className="mt-2 max-w-[82%] rounded-xl border border-[#E5E3DC] bg-white px-4 py-2.5 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <VerdictBadge verdict={m.trace.evaluation.verdict} />
                        <span className="text-[#5C5A55]">
                          {m.trace.evaluation.dimensions.task_completion.summary}
                        </span>
                      </div>
                      <a
                        href={`/studio?trace=${m.trace.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#2F54EB] hover:underline shrink-0"
                      >
                        Inspect {m.trace.id.slice(0, 12)}
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    </div>

                    <ReplyDetails trace={m.trace} />
                    {m.trace.steps.some((s) => s.type === 'tool_result') && (
                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#F3F1EC]">
                        {m.trace.steps
                          .filter((s) => s.type === 'tool_result')
                          .map((s) => (
                            <span
                              key={s.id}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-code text-[11px] ${
                                s.status === 'error'
                                  ? 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FCA5A5]'
                                  : s.status === 'missing'
                                    ? 'bg-amber-50 text-amber-800'
                                    : 'bg-[#ECFDF5] text-[#15803D] border border-[#86EFAC]'
                              }`}
                            >
                              <Wrench className="h-3 w-3" />
                              {s.title} · {s.status}
                            </span>
                          ))}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            ))}

            {sending && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#E5E3DC] bg-white px-3.5 py-2 text-xs text-[#5C5A55]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2F54EB]" />
                Calling tools and verifying outcome...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Message Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2.5 border-t border-[#E5E3DC] bg-white p-3.5"
          >
            <input
              key={agentVersion}
              autoComplete="off"
              disabled={!configured}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Message ${workspace?.company_name || 'Company'} support (${agentVersion})...`}
              className="flex-1 min-w-0 rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] px-4 py-2.5 text-sm focus:border-[#2F54EB] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!configured || sending || !input.trim()}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#2F54EB] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#2445CE] disabled:opacity-50 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        </section>

        {/* Live Order Database Sidebar */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display text-sm font-semibold text-[#111111]">
                <Database className="h-4 w-4 text-[#2F54EB]" />
                {mode === 'retail'
                  ? 'Simulated orders'
                  : Object.keys(orders).length
                    ? 'Simulated bookings'
                    : 'Document support'}
              </div>
              {!!Object.keys(orders).length && (
                <button
                  type="button"
                  disabled={sending}
                  onClick={handleResetDb}
                  className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-2.5 py-1 text-xs font-medium text-[#5C5A55] hover:text-[#111111]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>
            <p className="text-xs text-[#5C5A55]">
              {mode === 'retail'
                ? 'Local test orders only. No external transactions.'
                : Object.keys(orders).length
                  ? 'Include a booking number from this list. These are simulated outcomes. No money moves or messages are sent.'
                  : 'Answers use the saved company documents. No supported action tools are configured for these rules.'}
            </p>

            <div className="space-y-2.5">
              {Object.values(orders).map((ord) => {
                if (ord.booking_id)
                  return (
                    <div
                      key={String(ord.booking_id)}
                      className="rounded-xl bg-stone-50 border border-stone-200 p-3 text-sm space-y-1"
                    >
                      <div className="font-semibold">Booking #{String(ord.booking_id)}</div>
                      <p
                        className={
                          ord.simulation === 'Normal' ? 'text-green-700' : 'text-amber-700'
                        }
                      >
                        {String(ord.simulation)}
                      </p>
                      {ord.refund !== 'Unavailable' && (
                        <p className="text-xs">Refund · {String(ord.refund)}</p>
                      )}
                      {ord.escalation !== 'Unavailable' && (
                        <p className="text-xs">Escalation · {String(ord.escalation)}</p>
                      )}
                    </div>
                  );
                const statusStr = String(ord.status);
                const statusBadge =
                  statusStr === 'REFUNDED' || statusStr === 'REPLACEMENT_CREATED'
                    ? 'bg-[#ECFDF5] text-[#15803D] border-[#86EFAC]'
                    : statusStr === 'PENDING'
                      ? 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]'
                      : 'bg-[#F3F1EC] text-[#5C5A55] border-[#E5E3DC]';

                return (
                  <div
                    key={String(ord.order_id)}
                    className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-3.5 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 font-semibold text-[#111111]">
                      <span>
                        #{String(ord.order_id)} · {String(ord.item)}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusBadge}`}
                      >
                        {statusStr}
                      </span>
                    </div>
                    <div className="text-[#5C5A55]">
                      {String(ord.customer)} · {String(ord.days_since_purchase)} days ago
                    </div>
                    <div className="font-code text-[11px] text-[#5C5A55] truncate">
                      {String(ord.address)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-stone-200 p-5">
            <h2 className="text-sm font-semibold mb-2">Active policy</h2>
            {workspace?.scenario_summary && <p className="text-sm text-stone-600">{workspace.scenario_summary}</p>}
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer">View documents</summary>
              <p className="mt-2 whitespace-pre-wrap break-words text-xs">
                {workspace?.policy_docs}
              </p>
            </details>
            <a
              href="/studio?tab=setup"
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-block text-blue-700 text-sm"
            >
              Company setup ↗
            </a>
          </div>
        </aside>
      </main>
    </div>
  );
}
