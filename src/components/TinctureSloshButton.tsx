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
  '244, 143, 177', // #F48FB1 pink arc
  '56, 189, 248',  // #38BDF8 sky arc
  '251, 191, 36',  // #FBBF24 amber arc
  '47, 84, 235',   // #2F54EB action blue
];

interface TinctureSloshButtonProps {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  target?: string;
  rel?: string;
  variant?: 'dark' | 'light' | 'blue';
  className?: string;
}

export function TinctureSloshButton({
  children,
  onClick,
  href,
  target,
  rel,
  variant = 'dark',
  className = '',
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
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener('resize', resize);

    function tick() {
      if (!canvas || !ctx) return;
      const rect = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);

      const next: SwirlDrop[] = [];
      for (const d of dropsRef.current) {
        d.x += d.vx;
        d.y += d.vy;
        // Gentle curl swirl
        const curlX = -d.vy * 0.08;
        const curlY = d.vx * 0.08;
        d.vx = d.vx * 0.96 + curlX;
        d.vy = d.vy * 0.96 + curlY;
        d.r += 0.35;
        d.alpha *= 0.945;

        if (d.alpha > 0.015) {
          const grad = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r);
          grad.addColorStop(0, `rgba(${d.color}, ${d.alpha})`);
          grad.addColorStop(0.55, `rgba(${d.color}, ${d.alpha * 0.55})`);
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
    const dx = prev ? (x - prev.x) * 0.14 : (Math.random() - 0.5) * 1.4;
    const dy = prev ? (y - prev.y) * 0.14 : (Math.random() - 0.5) * 1.4;
    lastPosRef.current = { x, y };

    const c = CLAY_DYE_PALETTE[colorIdxRef.current % CLAY_DYE_PALETTE.length];
    colorIdxRef.current += 1;

    dropsRef.current.push({
      x,
      y,
      vx: Math.max(-2.5, Math.min(2.5, dx + (Math.random() - 0.5) * 0.9)),
      vy: Math.max(-2.5, Math.min(2.5, dy + (Math.random() - 0.5) * 0.9)),
      r: 14,
      alpha: variant === 'light' ? 0.55 : 0.72,
      color: c,
    });
    if (dropsRef.current.length > 48) {
      dropsRef.current.shift();
    }
  }

  const baseStyle =
    variant === 'dark'
      ? 'bg-[#0A0A0A] text-white shadow-sm'
      : variant === 'blue'
        ? 'bg-[#2F54EB] text-white shadow-sm'
        : 'bg-[#F0EEEB] text-[#111111] border border-[#E5E3DC]';

  const sharedClasses = `relative overflow-hidden cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition-transform active:scale-[0.98] ${baseStyle} ${className}`;

  const innerContent = (
    <>
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full"
        aria-hidden="true"
      />
      <span className="pointer-events-none absolute inset-x-2 top-0.5 h-[1px] rounded-full bg-white/30" />
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {children}
      </span>
    </>
  );

  if (href) {
    if (target === '_blank') {
      return (
        <a
          href={href}
          target={target}
          rel={rel || 'noreferrer'}
          onMouseMove={spawnDye}
          onMouseLeave={() => {
            lastPosRef.current = null;
          }}
          className={sharedClasses}
        >
          {innerContent}
        </a>
      );
    }
    return (
      <Link
        href={href}
        onMouseMove={spawnDye}
        onMouseLeave={() => {
          lastPosRef.current = null;
        }}
        className={sharedClasses}
      >
        {innerContent}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseMove={spawnDye}
      onMouseLeave={() => {
        lastPosRef.current = null;
      }}
      className={sharedClasses}
    >
      {innerContent}
    </button>
  );
}
