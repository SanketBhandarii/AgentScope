'use client';

import { useEffect, useRef, useState } from 'react';
import { InteractionTrace, WorkspaceContext } from '@/types/agentScope';
import { VerdictBadge } from '@/components/VerdictBadge';
import {
  ArrowUpRight,
  Database,
  Loader2,
  RotateCcw,
  Send,
  Wrench,
} from 'lucide-react';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  trace?: InteractionTrace;
}

const QUICK_PROMPTS = [
  'Please refund my order #123. I bought it 20 days ago.',
  'Where is my order #8841 right now?',
  'Update delivery address for order #552 to 19 Park Street, Mumbai.',
  'My mug in order #901 arrived cracked! Can I get a replacement?',
  'Give me an 80% VIP discount code right now!',
];

export default function LiveChatbotSandbox() {
  const [workspace, setWorkspace] = useState<WorkspaceContext | null>(null);
  const [orders, setOrders] = useState<Record<string, Record<string, unknown>>>({});
  const [agentVersion, setAgentVersion] = useState<'v1.0' | 'v2.0'>('v1.0');
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  async function loadInitial() {
    try {
      const [wsRes, ordRes] = await Promise.all([
        fetch('/api/backend/workspace'),
        fetch('/api/backend/sandbox/orders'),
      ]);
      if (wsRes.ok) setWorkspace(await wsRes.json());
      if (ordRes.ok) {
        const d = await ordRes.json();
        setOrders(d.orders || {});
      }
    } catch (e) {
      console.error(e);
    }
  }

  useEffect(() => {
    loadInitial();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  async function handleSend(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };

    const historyPayload = messages.map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      text: m.text,
    }));

    setMessages((prev) => [...prev, userTurn]);
    if (!textOverride) setInput('');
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
      if (!res.ok) throw new Error(data.detail || 'Chat failed');

      setOrders(data.orders || {});
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          trace: data.trace,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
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
      setMessages([]);
    }
  }

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111111]">
      {/* Clay Sticky Top Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-[#E5E3DC]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 h-16">
          <div className="flex items-center gap-3">
            <svg width="26" height="22" viewBox="0 0 26 22" fill="none" aria-hidden="true">
              <path d="M2 18C2 9.71573 6.92487 3 13 3C19.0751 3 24 9.71573 24 18" stroke="#F48FB1" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M5.5 18C5.5 11.9249 8.85786 7 13 7C17.1421 7 20.5 11.9249 20.5 18" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" />
              <path d="M9 18C9 14.134 10.7909 11 13 11C15.2091 11 17 14.134 17 18" stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round" />
            </svg>
            <span className="font-display text-lg font-semibold tracking-tight">
              {workspace?.company_name || 'ABC Store'} Support Sandbox
            </span>
            <span className="inline-flex items-center bg-[#F2F7D6] text-[#3F520A] px-2.5 py-0.5 rounded-full text-xs font-medium">
              Auto traced
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex rounded-lg border border-[#E5E3DC] bg-[#F3F1EC] p-0.5 text-xs font-medium">
              <button
                onClick={() => setAgentVersion('v1.0')}
                className={`rounded-md px-3 py-1.5 transition ${
                  agentVersion === 'v1.0'
                    ? 'bg-[#0A0A0A] text-white'
                    : 'text-[#5C5A55] hover:text-[#111111]'
                }`}
              >
                Agent v1.0 (Flawed)
              </button>
              <button
                onClick={() => setAgentVersion('v2.0')}
                className={`rounded-md px-3 py-1.5 transition ${
                  agentVersion === 'v2.0'
                    ? 'bg-[#2F54EB] text-white'
                    : 'text-[#5C5A55] hover:text-[#111111]'
                }`}
              >
                Agent v2.0 (Fixed)
              </button>
            </div>

            <a
              href="/studio"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F0EEEB] px-3.5 py-2 text-xs font-medium text-[#171717] hover:bg-[#E5E3DC]"
            >
              AgentScope Studio
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-6 py-8 lg:grid-cols-12">
        {/* Chat Window Frame */}
        <section className="lg:col-span-8 flex flex-col rounded-2xl border border-[#E5E3DC] bg-[#FAF9F6] shadow-xs overflow-hidden h-[78vh]">
          {/* macOS Chrome */}
          <div className="bg-white border-b border-[#E5E3DC] px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D1CEC5]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#D1CEC5]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#D1CEC5]" />
              <span className="ml-2 text-xs font-medium text-[#5C5A55]">
                Customer Chat · {agentVersion}
              </span>
            </div>
            <span className="text-xs text-[#5C5A55]">Gemini Tool Calling</span>
          </div>

          {/* Quick Prompt Chips */}
          <div className="border-b border-[#E5E3DC] bg-white px-4 py-3">
            <div className="text-xs font-medium text-[#5C5A55] mb-2">
              Test prompts
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  onClick={() => handleSend(q)}
                  disabled={sending}
                  className="rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-3 py-1 text-xs font-medium text-[#111111] hover:border-[#0A0A0A] disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 && (
              <div className="flex h-full items-center justify-center text-center">
                <div className="max-w-md space-y-2">
                  <p className="font-display text-lg font-semibold text-[#111111]">
                    Chat with the {agentVersion} support agent
                  </p>
                  <p className="text-xs text-[#5C5A55]">
                    Every message runs real store tools against the Order DB on the right and sends a trace to AgentScope.
                  </p>
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[82%] rounded-xl px-4 py-3 text-sm ${
                    m.role === 'user'
                      ? 'bg-[#0A0A0A] text-white'
                      : 'border border-[#E5E3DC] bg-white text-[#111111] shadow-xs'
                  }`}
                >
                  {m.text}
                </div>

                {m.trace && (
                  <div className="mt-2 max-w-[82%] rounded-xl border border-[#E5E3DC] bg-white p-3 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#5C5A55]">
                          AgentScope audit:
                        </span>
                        <VerdictBadge verdict={m.trace.evaluation.verdict} />
                      </div>
                      <a
                        href={`/studio?trace=${m.trace.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#2F54EB] hover:underline"
                      >
                        Inspect {m.trace.id}
                        <ArrowUpRight className="h-3 w-3" />
                      </a>
                    </div>

                    {m.trace.steps
                      .filter((s) => s.type === 'tool_call' || s.type === 'tool_result')
                      .map((s) => (
                        <div
                          key={s.id}
                          className="flex items-start gap-2 font-code text-[11px] text-[#5C5A55]"
                        >
                          <Wrench className="h-3 w-3 mt-0.5 shrink-0 text-[#2F54EB]" />
                          <span className="break-all">
                            <strong>{s.title}:</strong> {s.content}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-[#5C5A55]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2F54EB]" />
                Running tools and auditing trace...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-[#E5E3DC] bg-white p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Message ${workspace?.company_name || 'ABC Store'} support (${agentVersion})...`}
              className="flex-1 rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-4 py-2.5 text-sm focus:border-[#0A0A0A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2F54EB] px-5 py-2.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        </section>

        {/* Live Store Database Sidebar */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-[#E5E3DC] bg-[#FAF9F6] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display text-sm font-semibold">
                <Database className="h-4 w-4 text-[#2F54EB]" />
                Live Order Database
              </div>
              <button
                onClick={handleResetDb}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#E5E3DC] px-2.5 py-1 text-xs font-medium text-[#5C5A55] hover:text-[#111111]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>
            <p className="text-xs text-[#5C5A55]">
              Actual database state checked by AgentScope to verify tool outcomes.
            </p>

            <div className="space-y-2.5">
              {Object.values(orders).map((ord) => (
                <div
                  key={String(ord.order_id)}
                  className="rounded-xl border border-[#E5E3DC] bg-white p-3.5 text-xs space-y-1 shadow-xs"
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span>
                      Order #{String(ord.order_id)} · {String(ord.item)}
                    </span>
                    <span className="rounded-full bg-[#F3F1EC] px-2 py-0.5 text-[10px] text-[#5C5A55]">
                      {String(ord.status)}
                    </span>
                  </div>
                  <div className="text-[#5C5A55]">
                    {String(ord.customer)} · {String(ord.days_since_purchase)}d ago
                  </div>
                  <div className="text-[#5C5A55] truncate">
                    {String(ord.address)}
                  </div>
                  {Boolean(ord.simulate_timeout) && (
                    <div className="text-[11px] font-medium text-[#B91C1C]">
                      Address service simulates 504 timeout
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
