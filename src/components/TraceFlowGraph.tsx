'use client';

import { useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  Edge,
  Node,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { OutcomeRecord, TraceStep, VerdictStatus } from '@/types/agentScope';

interface TraceFlowGraphProps {
  steps: TraceStep[];
  verdict: VerdictStatus;
  outcomeRecord?: OutcomeRecord | null;
}

const STATUS_BG: Record<string, string> = {
  ok: '#FFFFFF',
  error: '#FEE2E2',
  warning: '#FEF3C7',
  missing: '#FEF3C7',
};

export function TraceFlowGraph({
  steps,
  verdict,
  outcomeRecord,
}: TraceFlowGraphProps) {
  const { nodes, edges } = useMemo(() => {
    const allItems = steps.map((s) => ({
      id: s.id,
      title: s.title,
      content: s.content,
      status: s.status || 'ok',
    }));

    if (outcomeRecord) {
      allItems.push({
        id: 'outcome-db',
        title: outcomeRecord.resource,
        content: outcomeRecord.actual_state,
        status: outcomeRecord.verified ? 'ok' : 'error',
      });
    }

    const generatedNodes: Node[] = allItems.map((item, idx) => ({
      id: item.id,
      position: { x: idx * 240, y: idx % 2 === 0 ? 30 : 110 },
      data: {
        label: (
          <div className="text-left">
            <div className="text-xs font-semibold text-[#111111] leading-snug">
              {item.title}
            </div>
            <div className="mt-1 text-[11px] text-[#5C5A55] line-clamp-2">
              {item.content}
            </div>
          </div>
        ),
      },
      style: {
        background: STATUS_BG[item.status] || '#FFFFFF',
        border: `1px solid ${item.status === 'error' ? '#B91C1C' : '#E5E3DC'}`,
        borderRadius: '10px',
        padding: '10px 12px',
        width: 205,
        boxShadow: '0 1px 2px rgba(17, 17, 17, 0.05)',
      },
    }));

    const generatedEdges: Edge[] = allItems.slice(0, -1).map((item, idx) => {
      const nextItem = allItems[idx + 1];
      const isMismatch =
        (verdict === 'fake_success' || verdict === 'failed') &&
        (nextItem.status === 'error' || item.status === 'error');
      const isMissing = nextItem.status === 'missing' || item.status === 'missing';

      const strokeColor = isMismatch
        ? '#B91C1C'
        : isMissing
          ? '#B45309'
          : '#2F54EB';

      return {
        id: `e-${item.id}-${nextItem.id}`,
        source: item.id,
        target: nextItem.id,
        animated: true,
        style: { stroke: strokeColor, strokeWidth: 1.8 },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: strokeColor,
        },
      };
    });

    return { nodes: generatedNodes, edges: generatedEdges };
  }, [steps, verdict, outcomeRecord]);

  return (
    <div className="h-[240px] w-full bg-[#FAF9F6] overflow-hidden">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#E5E3DC" gap={20} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
