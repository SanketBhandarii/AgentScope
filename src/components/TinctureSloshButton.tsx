'use client';

import { MouseEvent, ReactNode, useEffect, useRef } from 'react';
import Link from 'next/link';

interface SwirlDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  color: string;
}

const CLAY_DYE_PALETTE = [
  '56, 189, 248',  // #38BDF8 sky
  '244, 143, 177', // #F48FB1 pink
  '251, 191, 36',  // #FBBF24 amber
  '129, 140, 248', // #818CF8 indigo
];

interface TinctureSloshButtonProps {
  label: string;
  onClick?: () => void;
  href?: string;
  target?: string;
  variant?: 'blue' | 'light' | 'dark';
  width?: number;
  height?: number;
  icon?: ReactNode;
}

/**
 * Lightweight 2D-canvas dye-swirl button styled to match Clay Workflows.
 * Avoids allocating heavy WebGL2 fluid framebuffers in headers/navbars.
 */
export function TinctureSloshButton({
  label,
  onClick,
  href,
  target,
  variant = 'blue',
  width,
  height = 42,
  icon,
}: TinctureSloshButtonProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dropsRef = useRef<SwirlDrop[]>([]);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const colorIdxRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    function resize() {
      if (!canvas || !ctx) return;
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
    }

    resize();
    window.addEventListener('resize', resize);

    function tick() {
      if (!canvas || !ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const next: SwirlDrop[] = [];
      for (const d of dropsRef.current) {
        d.x += d.vx;
        d.y += d.vy;
        const curlX = -d.vy * 0.09;
        const curlY = d.vx * 0.09;
        d.vx = d.vx * 0.96 + curlX;
        d.vy = d.vy * 0.96 + curlY;
        d.r += 0.35;
        d.alpha *= 0.945;

        if (d.alpha > 0.02) {
          const grad = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r);
          grad.addColorStop(0, `rgba(${d.color}, ${d.alpha})`);
          grad.addColorStop(0.55, `rgba(${d.color}, ${d.alpha * 0.5})`);
          grad.addColorStop(1, `rgba(${d.color}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
          next.push(d);
        }
      }

      dropsRef.current = next;
      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  function spawnDye(e: MouseEvent<HTMLElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const prev = lastPosRef.current;
    const dx = prev ? (x - prev.x) * 0.14 : (Math.random() - 0.5) * 1.2;
    const dy = prev ? (y - prev.y) * 0.14 : (Math.random() - 0.5) * 1.2;
    lastPosRef.current = { x, y };

    const c = CLAY_DYE_PALETTE[colorIdxRef.current % CLAY_DYE_PALETTE.length];
    colorIdxRef.current += 1;

    dropsRef.current.push({
      x,
      y,
      vx: Math.max(-2.2, Math.min(2.2, dx + (Math.random() - 0.5) * 0.8)),
      vy: Math.max(-2.2, Math.min(2.2, dy + (Math.random() - 0.5) * 0.8)),
      r: 14,
      alpha: variant === 'light' ? 0.55 : 0.72,
      color: c,
    });
    if (dropsRef.current.length > 36) {
      dropsRef.current.shift();
    }
  }

  const baseStyle =
    variant === 'blue'
      ? 'bg-[#2F54EB] text-white'
      : variant === 'dark'
        ? 'bg-[#0A0A0A] text-white'
        : 'bg-[#F0EEEB] text-[#111111] border border-[#E5E3DC]';

  const classes = `relative overflow-hidden cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-xl px-4 text-[13px] font-medium transition-transform active:scale-[0.98] ${baseStyle}`;

  const content = (
    <>
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full"
        aria-hidden="true"
      />
      <span className="pointer-events-none absolute inset-x-3 top-0.5 h-[1px] rounded-full bg-white/35" />
      <span className="relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap">
        {label}
        {icon}
      </span>
    </>
  );

  const inlineSize = {
    height: `${height}px`,
    ...(width ? { minWidth: `${width}px` } : {}),
  };

  if (href) {
    if (target === '_blank') {
      return (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          style={inlineSize}
          onMouseMove={spawnDye}
          onMouseLeave={() => {
            lastPosRef.current = null;
          }}
          className={classes}
        >
          {content}
        </a>
      );
    }
    return (
      <Link
        href={href}
        style={inlineSize}
        onMouseMove={spawnDye}
        onMouseLeave={() => {
          lastPosRef.current = null;
        }}
        className={classes}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      style={inlineSize}
      onMouseMove={spawnDye}
      onMouseLeave={() => {
        lastPosRef.current = null;
      }}
      className={classes}
    >
      {content}
    </button>
  );
}
