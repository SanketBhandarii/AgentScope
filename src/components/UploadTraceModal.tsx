'use client';

import { useState } from 'react';
import { InteractionTrace } from '@/types/agentScope';
import { api, message } from './auditApi';
import { X } from 'lucide-react';

interface UploadTraceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTraceEvaluated: (trace: InteractionTrace) => void;
  onImported: () => Promise<void>;
}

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
