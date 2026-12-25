'use client';

import { useEffect, useRef, useState } from 'react';
import { Application, Container, Graphics, Text, TextStyle } from 'pixi.js';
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
  const appRef = useRef<Application | null>(null);
  const sceneRef = useRef<Container | null>(null);
  const onSelectRef = useRef(onSelectStep);
  const [fallbackSvg, setFallbackSvg] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelectStep;
  }, [onSelectStep]);

  const drawScene = useRef<() => void>(() => {});

  drawScene.current = () => {
    const app = appRef.current;
    const scene = sceneRef.current;
    const container = containerRef.current;
    if (!app || !scene || !container) return;

    scene.removeChildren();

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
    const parentWidth = container.parentElement?.clientWidth || 720;
    const width = Math.max(parentWidth, minCanvasWidth);
    const height = 165;

    app.renderer.resize(width, height);
    container.style.width = `${width}px`;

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
    scene.addChild(lines);

    const packet = new Graphics();
    scene.addChild(packet);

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
        if (onSelectRef.current && st.id !== 'outcome-db') {
          onSelectRef.current(st.id);
        }
      });
      scene.addChild(box);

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
      scene.addChild(label);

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
      scene.addChild(sub);
    });

    (scene as Container & { __packetMeta?: { packet: Graphics; marginX: number; usableW: number; count: number; color: number } }).__packetMeta = {
      packet,
      marginX,
      usableW,
      count: stages.length,
      color:
        verdict === 'fake_success' || verdict === 'failed'
          ? 0xff6c4c
          : verdict === 'uncertain'
            ? 0xffa946
            : 0x034f46,
    };
  };

  // Initialize single PixiJS instance once on mount
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let destroyed = false;
    let instance: Application | null = null;

    async function initOnce() {
      if (!container) return;
      try {
        const app = new Application();
        await app.init({
          width: Math.max(container.parentElement?.clientWidth || 720, 720),
          height: 165,
          backgroundColor: 0xffffeb,
          antialias: true,
          resolution: 1,
        });

        if (destroyed) {
          app.destroy(true);
          return;
        }

        instance = app;
        appRef.current = app;
        const scene = new Container();
        sceneRef.current = scene;
        app.stage.addChild(scene);

        container.innerHTML = '';
        container.appendChild(app.canvas);

        let t = 0;
        app.ticker.add((ticker) => {
          t += ticker.deltaTime * 0.012;
          const meta = (
            scene as Container & {
              __packetMeta?: {
                packet: Graphics;
                marginX: number;
                usableW: number;
                count: number;
                color: number;
              };
            }
          ).__packetMeta;
          if (!meta || meta.count <= 1) return;
          meta.packet.clear();
          const px = meta.marginX + (t % 1) * meta.usableW;
          meta.packet.circle(px, 82, 4.5).fill(meta.color);
        });

        drawScene.current();
      } catch {
        if (!destroyed) setFallbackSvg(true);
      }
    }

    initOnce();

    return () => {
      destroyed = true;
      appRef.current = null;
      sceneRef.current = null;
      if (instance) {
        instance.destroy(true);
      }
    };
  }, []);

  // Redraw scene nodes cleanly without recreating WebGL context
  useEffect(() => {
    drawScene.current();
  }, [steps, verdict, outcomeRecord, selectedStepId]);

  if (fallbackSvg) {
    return (
      <div className="w-full overflow-x-auto rounded-xl border border-[#E4E4D0] bg-[#FFFFEB] p-6">
        <div className="flex items-center gap-4 min-w-max">
          {steps.map((s) => (
            <button
              key={s.id}
              onClick={() => onSelectStep?.(s.id)}
              className="rounded-xl border border-[#1A1A1A] bg-white px-4 py-2.5 text-xs font-semibold"
            >
              {SHORT_LABEL[s.type] || s.title}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto rounded-xl border border-[#E4E4D0] bg-[#FFFFEB]">
      <div ref={containerRef} className="h-[165px]" />
    </div>
  );
}
