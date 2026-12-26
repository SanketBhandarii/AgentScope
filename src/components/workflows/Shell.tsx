'use client';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import {
  ScanLine, Siren, GitCompareArrows, BookOpen, BookOpenCheck,
  Cable, Upload, MessageCircle, CircleHelp, PanelLeft, ChevronRight, X,
} from 'lucide-react';
import type { InteractionTrace, WorkspaceContext } from '@/types/agentScope';

import './workspace.css';

const pages = {
  setup: [BookOpen, 'Company setup'],
  traces: [ScanLine, 'Interactions'],
  incidents: [Siren, 'Incidents'],
  impact: [BookOpenCheck, 'Policy impact'],
  compare: [GitCompareArrows, 'Release gate'],
} as const;
export type Tab = keyof typeof pages;
export const isTab = (s: string | null): s is Tab => !!s && Object.hasOwn(pages, s);
export const sources = {
  external: ['Imports & webhooks', 'Records supplied by file or API. An import can contain examples. Check the dataset before presenting it as customer traffic.'],
  sandbox: ['Chatbot tests', 'These are saved test conversations. Booking, payment and support actions are simulated.'],
  suite: ['Version tests', 'Paired test cases for the Release gate. These are excluded from incident counts.'],
  replay: ['Replays', 'Isolated reruns of saved interactions. The original outcomes stay unchanged.'],
  demo: ['Demo data', 'Fictional examples for practice. These are separate from your supplied records.'],
  probe: ['Policy probes', 'Generated test prompts used to check policy behavior.'],
  legacy: ['Unknown source', 'Older records with no confirmed source.'],
} as const;
export type Source = keyof typeof sources;
export function sourceOf(t: InteractionTrace): Source {
  if (t.replay_mode || t.origin === 'replay') return 'replay';
  if (t.suite_id || t.origin === 'regression') return 'suite';
  if (['audit','webhook'].includes(t.origin)) return 'external';
  if (['demo','sandbox','probe'].includes(t.origin)) return t.origin as Source;
  return 'legacy';
}
export function sourceLabel(t: InteractionTrace) {
  if (t.evaluation_profile === 'general') return 'General assistant · SDK';
  if (sourceOf(t) === 'external') return t.origin === 'audit' ? 'Imported' : 'Webhook';
  if (t.suite_id) return 'Version test · ' + t.suite_id;
  return sources[sourceOf(t)][0];
}
type Props = {
  tab: Tab;
  go: (key: Tab) => void;
  workspace: WorkspaceContext | null;

  upload: () => void;

  children: ReactNode;
};
export function Shell({ tab, go, workspace, upload, children }: Props) {
  const [wide, setWide] = useState(false);
  const [popup, setPopup] = useState('');
  const options = Object.keys(pages) as Tab[];
  return (
    <div className={'as-shell ' + (wide ? 'expanded' : '')}>
      <aside className="as-rail">
        <Link href="/" title="AgentScope home" className="as-mark">
          <svg width="32" height="32" viewBox="0 0 32 32" aria-label="AgentScope">
            <path d="M3 24V16a13 13 0 0 1 26 0v8" stroke="#91afff" strokeWidth="4" fill="none" />
            <path d="M9 24v-8a7 7 0 0 1 14 0v8" stroke="white" strokeWidth="4" fill="none" />
            <circle cx="16" cy="20" r="3" fill="#9ce9c8" />
          </svg>
          <span>AgentScope</span>
        </Link>
        <button
          title="Toggle navigation"
          aria-label="Toggle navigation"
          onClick={() => setWide(!wide)}
        >
          <PanelLeft />
          <span>Navigation</span>
        </button>
        <nav>
          {options.map((k) => {
            const [Icon, name] = pages[k];
            return (
              <button
                key={k}
                title={name}
                aria-label={name}
                aria-current={tab === k ? 'page' : undefined}
                onClick={() => {
                  go(k);
                  if (window.innerWidth <= 960) setWide(false);
                }}
              >
                <Icon />
                <span>{name}</span>
              </button>
            );
          })}
        </nav>
        <button aria-label="Quick guide" title="Quick guide" onClick={() => setPopup('help')}>
          <CircleHelp />
          <span>Quick guide</span>
        </button>
      </aside>
      <div className="as-body">
        <header className="as-header">
          <button className="as-workspace" title="Company setup" onClick={() => go('setup')}>
            <b>{workspace?.company_name?.slice(0, 1) || 'A'}</b>
            <span>{workspace?.company_name || 'Workspace'}</span>
          </button>
          <ChevronRight size={15} color="#959baa" />
          <strong>{pages[tab][1]}</strong>
          <div className="as-actions">
            <a href="http://127.0.0.1:8011/" target="_blank" rel="noreferrer"
              aria-label="External chat" title="External LangChain chat">
              <Cable /><span>External chat</span>
            </a>
            <a
              href="/sandbox"
              target="_blank"
              rel="noreferrer"
              aria-label="Test chatbot"
              title="Test chatbot"
            >
              <MessageCircle />
              <span>Test chatbot</span>
            </a>
            <button
              className="as-border"
              onClick={upload}
              aria-label="Import data"
              title="Import data"
            >
              <Upload />
              <span>Import data</span>
            </button>
          </div>
        </header>
        {children}
      </div>
      {popup && (
        <dialog
          className="as-dialog"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => setPopup('')}
        >
          <div className="wf-row">
            <h2>How to review a support agent</h2>
            <button aria-label="Close" onClick={() => setPopup('')}><X /></button>
          </div>
          <p><b>1 · Company setup</b> — Save the business scenario, behavior and policy. These guide new evaluations.</p>
          <p><b>2 · Import data</b> — Upload conversations with execution logs and outcomes. For a simulated conversation, choose Test chatbot.</p>
          <p><b>3 · Interactions</b> — Choose one source. Open a case and compare the reply with the tool result and final record.</p>
          <p><b>4 · Incidents</b> — Find repeated problems for that source. A single interaction may have several findings.</p>
          <p><b>5 · Policy impact</b> — Preview a draft against saved claims without changing the active policy.</p>
          <p><b>6 · Release gate</b> — Compare the same requests across versions. With too few matches or uncertain outcomes, collect more evidence.</p>
        </dialog>
      )}
    </div>
  );
}
