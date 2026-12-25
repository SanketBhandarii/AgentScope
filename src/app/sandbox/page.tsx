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
  const [mounted, setMounted] = useState(false);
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
    setMounted(true);
    loadInitial();
  }, []);

  if (!mounted) {
    return <div className="min-h-screen bg-[#FFFFEB]" />;
  }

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
    <div className="min-h-screen bg-[#FFFFEB] text-[#1A1A1A]">
      <header className="border-b border-[#E4E4D0] bg-[#FFFFEB]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-display text-xl font-bold">
                {workspace?.company_name || 'ABC Store'} Support Chatbot
              </h1>
              <span className="rounded-full bg-[#F0D7FF] px-3 py-0.5 text-xs font-semibold text-[#1A1A1A]">
                Auto traced to AgentScope
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#4A4A43]">
              Live Gemini tool calling agent connected to real order database
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex rounded-full border border-[#E4E4D0] bg-[#F6F6E0] p-1 text-xs font-semibold">
              <button
                onClick={() => setAgentVersion('v1.0')}
                className={`rounded-full px-3.5 py-1 transition ${
                  agentVersion === 'v1.0'
                    ? 'bg-[#FF6C4C] text-white'
                    : 'text-[#4A4A43]'
                }`}
              >
                Agent v1.0 (Flawed)
              </button>
              <button
                onClick={() => setAgentVersion('v2.0')}
                className={`rounded-full px-3.5 py-1 transition ${
                  agentVersion === 'v2.0'
                    ? 'bg-[#034F46] text-[#FFFFEB]'
                    : 'text-[#4A4A43]'
                }`}
              >
                Agent v2.0 (Fixed)
              </button>
            </div>

            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-[#1A1A1A] bg-white px-4 py-1.5 text-xs font-semibold hover:bg-[#F6F6E0]"
            >
              Open AgentScope
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-12">
        {/* Chat Column */}
        <section className="lg:col-span-8 flex flex-col rounded-2xl border-2 border-[#1A1A1A] bg-white shadow-[4px_4px_0px_#1A1A1A] overflow-hidden h-[78vh]">
          {/* Quick Test Chips */}
          <div className="border-b border-[#E4E4D0] bg-[#F6F6E0]/60 px-4 py-3">
            <div className="text-[11px] font-semibold text-[#8C8C80] mb-2">
              Try a test message or type your own below:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  onClick={() => handleSend(q)}
                  disabled={sending}
                  className="rounded-full border border-[#E4E4D0] bg-white px-3 py-1 text-xs font-medium text-[#1A1A1A] hover:border-[#1A1A1A] disabled:opacity-50"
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
                  <p className="font-display text-lg font-bold">
                    Chat with the live {agentVersion} support bot
                  </p>
                  <p className="text-xs text-[#4A4A43]">
                    Every message executes real tools against the Store DB on the right and streams a full trace to AgentScope automatically.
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
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm ${
                    m.role === 'user'
                      ? 'bg-[#034F46] text-[#FFFFEB]'
                      : 'border border-[#E4E4D0] bg-[#FFFFEB] text-[#1A1A1A]'
                  }`}
                >
                  {m.text}
                </div>

                {/* Inline Live Trace Summary for Assistant Reply */}
                {m.trace && (
                  <div className="mt-2 max-w-[82%] rounded-xl border border-[#E4E4D0] bg-[#F6F6E0]/70 p-3 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#4A4A43]">
                          AgentScope Audit:
                        </span>
                        <VerdictBadge verdict={m.trace.evaluation.verdict} />
                      </div>
                      <a
                        href={`/?trace=${m.trace.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#034F46] hover:underline"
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
                          className="flex items-start gap-2 font-mono text-[11px] text-[#4A4A43]"
                        >
                          <Wrench className="h-3 w-3 mt-0.5 shrink-0 text-[#034F46]" />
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
              <div className="flex items-center gap-2 text-xs text-[#4A4A43]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Agent is thinking, calling tools, and streaming trace...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-[#E4E4D0] bg-white p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Message ${workspace?.company_name || 'ABC Store'} support (${agentVersion})...`}
              className="flex-1 rounded-full border border-[#E4E4D0] bg-[#FFFFEB] px-4 py-2.5 text-sm focus:border-[#1A1A1A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#034F46] px-5 py-2.5 text-xs font-semibold text-[#FFFFEB] hover:bg-[#023b34] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        </section>

        {/* Live Store Database Panel */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-[#E4E4D0] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display text-sm font-bold">
                <Database className="h-4 w-4 text-[#034F46]" />
                Live Store Database
              </div>
              <button
                onClick={handleResetDb}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A4A43] hover:text-[#1A1A1A]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>
            <p className="text-xs text-[#4A4A43]">
              Real database records that AgentScope checks to verify if the bot actually completed the job.
            </p>

            <div className="space-y-2.5">
              {Object.values(orders).map((ord) => (
                <div
                  key={String(ord.order_id)}
                  className="rounded-xl border border-[#E4E4D0] bg-[#FFFFEB] p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>
                      Order #{String(ord.order_id)} ({String(ord.item)})
                    </span>
                    <span className="rounded-full bg-[#F6F6E0] px-2 py-0.5 text-[10px]">
                      {String(ord.status)}
                    </span>
                  </div>
                  <div className="text-[#4A4A43]">
                    Customer: {String(ord.customer)} · {String(ord.days_since_purchase)}d ago
                  </div>
                  <div className="text-[#4A4A43] truncate">
                    Address: {String(ord.address)}
                  </div>
                  {Boolean(ord.simulate_timeout) && (
                    <div className="text-[11px] font-semibold text-[#9A240C]">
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
