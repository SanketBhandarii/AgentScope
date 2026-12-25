'use client';

import { useState } from 'react';
import { InteractionTrace } from '@/types/agentScope';
import { Loader2, Play, X } from 'lucide-react';

interface LiveSimulatorModalProps {
  isOpen: boolean;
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
  onClose,
  onSimulated,
}: LiveSimulatorModalProps) {
  const [scenario, setScenario] =
    useState<(typeof SCENARIOS)[number]['id']>('refund_expired');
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1A1A]/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl border-2 border-[#1A1A1A] bg-[#FFFFEB] p-6 shadow-[4px_4px_0px_#1A1A1A]">
        <div className="flex items-center justify-between border-b border-[#E4E4D0] pb-3">
          <h2 className="font-display text-lg font-bold text-[#1A1A1A]">
            Simulate interaction
          </h2>
          <button
            onClick={onClose}
            className="rounded-full p-1 text-[#4A4A43] hover:bg-[#F6F6E0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setAgentVersion('v1.0')}
              className={`rounded-xl border p-3 text-left text-xs font-semibold transition ${
                agentVersion === 'v1.0'
                  ? 'border-2 border-[#1A1A1A] bg-[#FFF1EE]'
                  : 'border-[#E4E4D0] bg-white'
              }`}
            >
              Agent v1.0 (Old)
            </button>
            <button
              type="button"
              onClick={() => setAgentVersion('v2.0')}
              className={`rounded-xl border p-3 text-left text-xs font-semibold transition ${
                agentVersion === 'v2.0'
                  ? 'border-2 border-[#1A1A1A] bg-[#34D399]/15'
                  : 'border-[#E4E4D0] bg-white'
              }`}
            >
              Agent v2.0 (Fixed)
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
                    ? 'border-2 border-[#1A1A1A] bg-[#F0D7FF]/50'
                    : 'border-[#E4E4D0] bg-white hover:bg-[#F6F6E0]'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="rounded-lg bg-[#FFF1EE] px-3 py-2 text-xs text-[#9A240C]">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              onClick={onClose}
              className="rounded-full px-4 py-2 text-xs font-semibold text-[#4A4A43] hover:bg-[#F6F6E0]"
            >
              Cancel
            </button>
            <button
              onClick={handleRun}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#034F46] px-5 py-2 text-xs font-semibold text-[#FFFFEB] hover:bg-[#023b34] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Running...
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Run
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
