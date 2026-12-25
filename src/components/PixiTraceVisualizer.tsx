'use client';

import { useEffect, useRef } from 'react';
import { Application, Graphics, Text, TextStyle } from 'pixi.js';
import { OutcomeRecord, TraceStep, VerdictStatus } from '@/types/agentScope';

interface PixiTraceVisualizerProps {
  steps: TraceStep[];
  verdict: VerdictStatus;
  outcomeRecord?: OutcomeRecord | null;
  selectedStepId?: string;
  onSelectStep?: (stepId: string) => void;
}

const SHORT_LABEL: Record<string, string> = {
  user_message: 'User Prompt',
  doc_lookup: 'Policy Docs',
  tool_call: 'Tool Call',
  tool_result: 'Tool Result',
  final_reply: 'Agent Reply',
  agent_claim: 'Agent Claim',
  outcome_record: 'Outcome DB',
};

export function PixiTraceVisualizer({
  steps,
  verdict,
  outcomeRecord,
  selectedStepId,
  onSelectStep,
}: PixiTraceVisualizerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let destroyed = false;
    let app: Application | null = null;

    async function initPixi() {
      if (!container) return;

      const stages = steps.map((s) => ({
        id: s.id,
        title: SHORT_LABEL[s.type] || s.title.slice(0, 12),
        sub: `${s.duration_ms || 100}ms`,
        status: s.status,
      }));

      if (outcomeRecord) {
        stages.push({
          id: 'outcome-db',
          title: 'Outcome DB',
          sub: outcomeRecord.verified ? 'Verified' : 'Mismatch',
          status: outcomeRecord.verified ? 'ok' : 'error',
        });
      }

      const boxWidth = 112;
      const minGap = 28;
      const marginX = 76;
      const minCanvasWidth = stages.length * (boxWidth + minGap) + marginX;
      const width = Math.max(container.clientWidth, minCanvasWidth);
      const height = 165;

      const instance = new Application();
      await instance.init({
        width,
        height,
        backgroundColor: 0xffffeb,
        antialias: true,
        resolution: window.devicePixelRatio || 1,
        autoDensity: true,
      });

      if (destroyed) {
        instance.destroy(true);
        return;
      }

      app = instance;
      container.innerHTML = '';
      container.style.width = `${width}px`;
      container.appendChild(instance.canvas);

      const usableW = width - marginX * 2;
      const spacing = stages.length > 1 ? usableW / (stages.length - 1) : 0;
      const centerY = 82;

      const lines = new Graphics();
      for (let i = 0; i < stages.length - 1; i++) {
        const x1 = marginX + i * spacing;
        const x2 = marginX + (i + 1) * spacing;
        const isErr = stages[i + 1].status === 'error';
        const isWarn = stages[i + 1].status === 'missing';
        const color = isErr ? 0xff6c4c : isWarn ? 0xffa946 : 0x034f46;

        lines.moveTo(x1, centerY).lineTo(x2, centerY).stroke({
          width: 2.5,
          color,
          alpha: 0.4,
        });
      }
      instance.stage.addChild(lines);

      const packet = new Graphics();
      instance.stage.addChild(packet);

      stages.forEach((st, idx) => {
        const x = marginX + idx * spacing;
        const isErr = st.status === 'error';
        const isWarn = st.status === 'missing';
        const isSelected = st.id === selectedStepId;

        const box = new Graphics();
        box
          .roundRect(x - boxWidth / 2, centerY - 26, boxWidth, 52, 12)
          .fill(isErr ? 0xfff1ee : isWarn ? 0xfff8eb : isSelected ? 0xf0d7ff : 0xffffff)
          .stroke({
            width: isSelected ? 2.5 : 1.5,
            color: isErr ? 0xff6c4c : isWarn ? 0xffa946 : 0x1a1a1a,
          });
        box.eventMode = 'static';
        box.cursor = 'pointer';
        box.on('pointerdown', () => {
          if (onSelectStep && st.id !== 'outcome-db') {
            onSelectStep(st.id);
          }
        });
        instance.stage.addChild(box);

        const label = new Text({
          text: st.title,
          style: new TextStyle({
            fontFamily: 'Plus Jakarta Sans, sans-serif',
            fontSize: 11,
            fontWeight: '700',
            fill: isErr ? 0x9a240c : 0x1a1a1a,
          }),
        });
        label.anchor.set(0.5);
        label.position.set(x, centerY - 7);
        instance.stage.addChild(label);

        const sub = new Text({
          text: st.sub,
          style: new TextStyle({
            fontFamily: 'Plus Jakarta Sans, sans-serif',
            fontSize: 10,
            fontWeight: '500',
            fill: 0x4a4a43,
          }),
        });
        sub.anchor.set(0.5);
        sub.position.set(x, centerY + 11);
        instance.stage.addChild(sub);
      });

      let t = 0;
      const packetColor =
        verdict === 'fake_success' || verdict === 'failed'
          ? 0xff6c4c
          : verdict === 'uncertain'
            ? 0xffa946
            : 0x034f46;

      instance.ticker.add((ticker) => {
        t += ticker.deltaTime * 0.012;
        const progress = t % 1;
        packet.clear();
        if (stages.length > 1) {
          const px = marginX + progress * usableW;
          packet.circle(px, centerY, 4.5).fill(packetColor);
        }
      });
    }

    initPixi();

    return () => {
      destroyed = true;
      if (app) {
        app.destroy(true);
      }
    };
  }, [steps, verdict, outcomeRecord, selectedStepId, onSelectStep]);

  return (
    <div className="w-full overflow-x-auto rounded-xl border border-[#E4E4D0] bg-[#FFFFEB]">
      <div ref={containerRef} className="h-[165px]" />
    </div>
  );
}
