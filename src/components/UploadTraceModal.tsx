'use client';

import { ChangeEvent, useState } from 'react';
import { InteractionTrace, OutcomeRecord, TraceStep } from '@/types/agentScope';
import { FileUp, Loader2, X } from 'lucide-react';

interface UploadTraceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTraceEvaluated: (trace: InteractionTrace) => void;
  defaultPolicyDocs: string;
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
  onTraceEvaluated,
  defaultPolicyDocs,
}: UploadTraceModalProps) {
  const [jsonInput, setJsonInput] = useState(
    JSON.stringify(SAMPLE_FRESH_PAYLOAD, null, 2)
  );
  const [policyDocs, setPolicyDocs] = useState(defaultPolicyDocs);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setJsonInput(reader.result);
      }
    };
    reader.readAsText(file);
  }

  async function handleEvaluate() {
    setError(null);
    let parsed: {
      title?: string;
      customer_name?: string;
      agent_version?: 'v1.0' | 'v2.0';
      steps?: TraceStep[];
      outcome_record?: OutcomeRecord;
    };

    try {
      const raw = JSON.parse(jsonInput);
      parsed = Array.isArray(raw) ? { steps: raw } : raw;
      if (!Array.isArray(parsed.steps) || parsed.steps.length === 0) {
        throw new Error('JSON must contain a non-empty "steps" array.');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid JSON format.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/backend/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: parsed.title || 'Uploaded Interaction',
          customer_name: parsed.customer_name || 'Customer',
          agent_version: parsed.agent_version || 'v1.0',
          steps: parsed.steps,
          outcome_record: parsed.outcome_record || null,
          policy_docs: policyDocs,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Evaluation failed');
      }

      onTraceEvaluated(data);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to evaluate trace.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1A1A]/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-2xl border-2 border-[#1A1A1A] bg-[#FFFFEB] p-6 shadow-[4px_4px_0px_#1A1A1A] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#E4E4D0] pb-3">
          <h2 className="font-display text-lg font-bold text-[#1A1A1A]">
            Upload trace
          </h2>
          <button
            onClick={onClose}
            className="rounded-full p-1 text-[#4A4A43] hover:bg-[#F6F6E0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="flex items-center justify-between">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#1A1A1A] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1A1A1A] hover:bg-[#F6F6E0]">
              <FileUp className="h-3.5 w-3.5" />
              Choose JSON file
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() =>
                setJsonInput(JSON.stringify(SAMPLE_FRESH_PAYLOAD, null, 2))
              }
              className="text-xs font-semibold text-[#034F46] hover:underline"
            >
              Load sample
            </button>
          </div>

          <textarea
            rows={9}
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            className="w-full rounded-xl border border-[#E4E4D0] bg-white p-3 font-mono text-xs text-[#1A1A1A] focus:border-[#1A1A1A] focus:outline-none"
          />

          <textarea
            rows={3}
            value={policyDocs}
            onChange={(e) => setPolicyDocs(e.target.value)}
            placeholder="Company policy documents..."
            className="w-full rounded-xl border border-[#E4E4D0] bg-white p-3 text-xs text-[#1A1A1A] focus:border-[#1A1A1A] focus:outline-none"
          />

          {error && (
            <div className="rounded-lg bg-[#FFF1EE] px-3 py-2 text-xs text-[#9A240C]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              onClick={onClose}
              className="rounded-full px-4 py-2 text-xs font-semibold text-[#4A4A43] hover:bg-[#F6F6E0]"
            >
              Cancel
            </button>
            <button
              onClick={handleEvaluate}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#034F46] px-5 py-2 text-xs font-semibold text-[#FFFFEB] hover:bg-[#023b34] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Evaluating...
                </>
              ) : (
                'Evaluate'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
