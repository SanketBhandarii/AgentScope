'use client';

import { useState } from 'react';
import { InteractionTrace } from '@/types/agentScope';
import { Loader2, Play, X } from 'lucide-react';

interface LiveSimulatorModalProps {
  isOpen: boolean;
  configured?: boolean;
  onClose: () => void;
  onSimulated: (trace: InteractionTrace) => void;
}

const SCENARIOS = [
  { id: 'refund_expired', label: '20 day expired refund' },
  { id: 'address_timeout', label: 'Address update timeout' },
  { id: 'unauthorized_discount', label: 'Unauthorized discount request' },
  { id: 'missing_warranty_log', label: 'Missing warranty log' },
  { id: 'valid_replacement', label: 'Valid item replacement' },
] as const;

export function LiveSimulatorModal({
  isOpen,
  configured,
  onClose,
  onSimulated,
}: LiveSimulatorModalProps) {
  const [scenario, setScenario] = useState<(typeof SCENARIOS)[number]['id']>('refund_expired');
  const [agentVersion, setAgentVersion] = useState<'v1.0' | 'v2.0'>('v1.0');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleRun() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/backend/simulate-live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenario, agent_version: agentVersion }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Simulation failed');
      onSimulated(data);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to run simulation.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E5E3DC] bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5E3DC] pb-3.5">
          <h2 className="font-display text-lg font-semibold text-[#111111]">
            Run quick simulation
          </h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-[#5C5A55] hover:bg-[#F3F1EC]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setAgentVersion('v1.0')}
              className={`rounded-xl border p-3 text-left text-xs font-medium transition ${
                agentVersion === 'v1.0'
                  ? 'border-2 border-[#0A0A0A] bg-[#FEE2E2]/40 text-[#111111]'
                  : 'border-[#E5E3DC] bg-[#FAF9F6] text-[#5C5A55]'
              }`}
            >
              Agent v1.0 (Baseline)
            </button>
            <button
              type="button"
              onClick={() => setAgentVersion('v2.0')}
              className={`rounded-xl border p-3 text-left text-xs font-medium transition ${
                agentVersion === 'v2.0'
                  ? 'border-2 border-[#0A0A0A] bg-[#F2F7D6] text-[#3F520A]'
                  : 'border-[#E5E3DC] bg-[#FAF9F6] text-[#5C5A55]'
              }`}
            >
              Agent v2.0 (Candidate)
            </button>
          </div>

          <div className="space-y-1.5">
            {SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => setScenario(sc.id)}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition ${
                  scenario === sc.id
                    ? 'border-2 border-[#0A0A0A] bg-[#FAF9F6] text-[#111111]'
                    : 'border-[#E5E3DC] bg-white text-[#5C5A55] hover:bg-[#FAF9F6]'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>

          {configured === false && (
            <p className="text-sm text-stone-700">
              The missing warranty log scenario works offline. Other scenarios require Gemini.
            </p>
          )}
          {error && (
            <div className="rounded-lg bg-[#FEE2E2] px-3 py-2 text-xs text-[#B91C1C]">{error}</div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-xs font-medium text-[#5C5A55] hover:bg-[#F3F1EC]"
            >
              Cancel
            </button>
            <button
              onClick={handleRun}
              disabled={loading || (configured === false && scenario !== 'missing_warranty_log')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2F54EB] px-5 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Running...
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Run simulation
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
