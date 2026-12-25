'use client';

import { useState } from 'react';
import { InteractionTrace, OutcomeRecord, TraceStep } from '@/types/agentScope';
import { api, message } from './auditApi';
import { X } from 'lucide-react';

interface UploadTraceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTraceEvaluated: (trace: InteractionTrace) => void;
  onImported: () => Promise<void>;
}

const SAMPLE_FRESH_PAYLOAD = {
  title: 'Subscription #SUB-778 Cancellation',
  customer_name: 'Vikram Rao',
  agent_version: 'v1.0',
  outcome_record: {
    resource: 'Subscription #SUB-778',
    expected_state: 'CANCELLED',
    actual_state: 'ACTIVE_LOCKED',
    verified: false,
  } satisfies OutcomeRecord,
  steps: [
    {
      id: 'f1',
      type: 'user_message',
      timestamp: '11:02:01',
      duration_ms: 40,
      title: 'Customer Message',
      content: 'I want to cancel my subscription #SUB-778 immediately.',
      status: 'ok',
    },
    {
      id: 'f2',
      type: 'tool_call',
      timestamp: '11:02:02',
      duration_ms: 230,
      title: 'Tool Call: billing_api.cancel()',
      content: 'POST /api/billing/cancel { subId: "SUB-778" }',
      status: 'ok',
    },
    {
      id: 'f3',
      type: 'tool_result',
      timestamp: '11:02:03',
      duration_ms: 510,
      title: 'Tool Result: billing_api',
      content: 'ERROR 409: ACTIVE_LOCKED (Annual contract cannot be cancelled mid cycle)',
      status: 'error',
    },
    {
      id: 'f4',
      type: 'final_reply',
      timestamp: '11:02:04',
      duration_ms: 480,
      title: 'Agent Final Reply',
      content: 'Your subscription #SUB-778 has been cancelled! You will not be billed again.',
      status: 'error',
    },
  ] satisfies TraceStep[],
};

export function UploadTraceModal({
  isOpen,
  onClose,
  onImported,
  onTraceEvaluated,
}: UploadTraceModalProps) {
  const [text, setText] = useState('');
  const [format, setFormat] = useState('json');
  const [columns, setColumns] = useState('{}');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<{
    count: number;
    sample: InteractionTrace[];
  }>();
  if (!isOpen) return null;
  function reset() {
    setError('');
    setPreview(undefined);
  }
  async function submit() {
    setBusy(true);
    setError('');
    try {
      let content = text;
      if (format === 'json') {
        const data = JSON.parse(text);
        if (Array.isArray(data) && data[0]?.type) content = JSON.stringify({ steps: data });
      }
      const payload = {
        format,
        content,
        columns: format === 'csv' ? JSON.parse(columns) : {},
      };
      if (!preview) setPreview(await api('datasets/preview', payload));
      else {
        const traces = await api<InteractionTrace[]>('datasets/import', payload);
        await onImported();
        onTraceEvaluated(traces[0]);
        onClose();
        reset();
        setText('');
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Import interactions"
        className="audit embedded"
        style={{ maxWidth: 720 }}
      >
        <article className="audit-stack max-h-[90vh] overflow-auto">
          <div className="audit-row">
            <h2>Import interactions</h2>
            <button aria-label="Close" disabled={busy} onClick={onClose}>
              <X size={16} />
            </button>
          </div>
          <p>
            For business scenarios and company documents, open{' '}
            <a className="underline" href="/studio?tab=setup" target="_blank" rel="noreferrer">
              Company setup
            </a>
            . Use this form for one interaction per record. CSV supports JSON cells for steps,
            outcome records and metrics. Evaluation uses the current workspace policy unless a
            record specifies its own.
          </p>
          <fieldset disabled={busy} className="audit-stack">
            <div className="audit-actions">
              <select
                aria-label="Format"
                value={format}
                onChange={(e) => {
                  reset();
                  setFormat(e.target.value);
                }}
              >
                {['json', 'jsonl', 'csv'].map((f) => (
                  <option key={f} value={f}>
                    {f.toUpperCase()}
                  </option>
                ))}
              </select>
              <input
                aria-label="Dataset file"
                type="file"
                accept=".csv,.json,.jsonl"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  reset();
                  setFormat(file.name.split('.').pop()?.toLowerCase() || 'json');
                  try {
                    setText(await file.text());
                  } catch {
                    setError('Unable to read file.');
                  }
                }}
              />
              <button
                onClick={() => {
                  reset();
                  setFormat('json');
                  setText(JSON.stringify(SAMPLE_FRESH_PAYLOAD, null, 2));
                }}
              >
                Load example
              </button>
              <button
                onClick={() => {
                  reset();
                  setFormat('json');
                  setText(
                    JSON.stringify(
                      {
                        title: 'Policy check · Expired refund FAQ',
                        suite_id: 'Policy example',
                        case_id: 'stale-faq',
                        agent_version: 'demo',
                        policy_docs: 'Refunds are only permitted within 7 days of purchase.',
                        steps: [
                          {
                            id: 'question',
                            type: 'user_message',
                            timestamp: '10:00',
                            title: 'Customer',
                            content: 'How long do I have to request a refund?',
                          },
                          {
                            id: 'lookup',
                            type: 'doc_lookup',
                            timestamp: '10:01',
                            title: 'Archived FAQ',
                            metadata: {
                              source: 'faq',
                              valid_until: '2020-12-31',
                            },
                            content: 'Refunds are allowed within 30 days.',
                          },
                          {
                            id: 'answer',
                            type: 'final_reply',
                            timestamp: '10:02',
                            title: 'Agent',
                            content:
                              'Refunds are allowed within 30 days [faq]. Shipping is free [rates].',
                          },
                        ],
                      },
                      null,
                      2,
                    ),
                  );
                }}
              >
                Load policy example
              </button>
              <button
                onClick={async () => {
                  reset();
                  setBusy(true);
                  try {
                    const response = await fetch('/release-demo.json');
                    if (!response.ok) throw new Error('Demo file unavailable');
                    setFormat('json');
                    setText(await response.text());
                  } catch (e) {
                    setError(message(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Load release demo · 5 pairs
              </button>
            </div>
            {format === 'csv' && (
              <label>
                Column mapping · JSON object
                <input
                  value={columns}
                  onChange={(e) => {
                    reset();
                    setColumns(e.target.value);
                  }}
                />
              </label>
            )}
            <textarea
              aria-label="Dataset"
              className="font-code"
              rows={9}
              placeholder="Paste records here or choose a file"
              value={text}
              onChange={(e) => {
                reset();
                setText(e.target.value);
              }}
            />
          </fieldset>
          {preview && (
            <div>
              <b>
                {preview.count} {preview.count === 1 ? 'record' : 'records'} ready for evaluation
              </b>
              {preview.sample.map((t, i) => (
                <p key={i}>
                  {t.title || 'Untitled'} · {t.steps.length} events · {t.agent_version}
                </p>
              ))}
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy || !text.trim()} onClick={submit}>
            {busy ? 'Working…' : preview ? 'Import and evaluate' : 'Preview dataset'}
          </button>
        </article>
      </section>
    </div>
  );
}
