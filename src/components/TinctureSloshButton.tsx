'use client';

import React, { Component, useEffect, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';

const OriginTinctureSlosh = dynamic(
  () => import('@/vendor/originkit/tincture-slosh.mjs'),
  { ssr: false }
);

interface TinctureSloshButtonProps {
  label: string;
  onClick?: () => void;
  href?: string;
  target?: string;
  background?: string;
  variant?: 'blue' | 'light' | 'dark';
  width?: number;
  height?: number;
}

class SloshErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

const emptySubscribe = () => () => {};

function getWebgl2Snapshot(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2'));
  } catch {
    return false;
  }
}

export function TinctureSloshButton({
  label,
  onClick,
  href,
  target,
  background = '#FFFFFF',
  variant = 'blue',
  width = 128,
  height = 44,
}: TinctureSloshButtonProps) {
  const router = useRouter();
  const webgl2Ready = useSyncExternalStore(
    emptySubscribe,
    getWebgl2Snapshot,
    () => false
  );
  const [canvasVisible, setCanvasVisible] = useState(false);

  useEffect(() => {
    if (!webgl2Ready) return;
    // Let WebGL2 draw its first frame behind opacity-0 so frame-0 never flashes black
    const t = setTimeout(() => setCanvasVisible(true), 160);
    return () => clearTimeout(t);
  }, [webgl2Ready]);

  const colors =
    variant === 'light'
      ? {
          mode: 'gradient' as const,
          base: '#F0EEEB',
          dyes: ['#38BDF8', '#F48FB1', '#FBBF24', '#2F54EB'],
        }
      : variant === 'dark'
        ? {
            mode: 'gradient' as const,
            base: '#111111',
            dyes: ['#38BDF8', '#F48FB1', '#FBBF24', '#818CF8'],
          }
        : {
            mode: 'gradient' as const,
            base: '#2F54EB',
            dyes: ['#38BDF8', '#F48FB1', '#FBBF24', '#A78BFA'],
          };

  const textColor = variant === 'light' ? '#171717' : '#FFFFFF';

  const scale = Math.min(height, width / 1.5) / 800 || 0.055;
  const targetPillHeightPx = Math.max(32, height - 8);
  const targetPillWidthPx = Math.max(76, width - 8);
  const buttonHeight = Math.round(targetPillHeightPx / scale);
  const buttonWidth = Math.round(targetPillWidthPx / scale);
  const radius = Math.round(9 / scale);
  const fontSize = Math.round(13.5 / scale);

  function handleClick() {
    if (onClick) {
      onClick();
      return;
    }
    if (href) {
      if (target === '_blank') {
        window.open(href, '_blank', 'noopener,noreferrer');
      } else {
        router.push(href);
      }
    }
  }

  const fallbackButton = (
    <button
      type="button"
      onClick={handleClick}
      style={{ width: targetPillWidthPx, height: targetPillHeightPx }}
      className={`cursor-pointer inline-flex items-center justify-center rounded-[9px] text-[13.5px] font-semibold transition-colors ${
        variant === 'light'
          ? 'bg-[#F0EEEB] text-[#171717] hover:bg-[#E5E3DC]'
          : variant === 'dark'
            ? 'bg-[#111111] text-white hover:bg-[#2E2C29]'
            : 'bg-[#2F54EB] text-white hover:bg-[#2445CE]'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div
      style={{ width, height }}
      className="relative inline-flex items-center justify-center shrink-0 overflow-hidden cursor-pointer"
    >
      <div className="relative z-0">{fallbackButton}</div>

      {webgl2Ready && (
        <div
          className={`absolute inset-0 z-10 transition-opacity duration-300 ${
            canvasVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <SloshErrorBoundary fallback={fallbackButton}>
            <OriginTinctureSlosh
              label={label}
              background={background}
              textColor={textColor}
              buttonWidth={buttonWidth}
              buttonHeight={buttonHeight}
              radius={radius}
              fade={2.5}
              font={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 600, fontSize }}
              colors={colors}
              reflection={{ intensity: 0, distance: 0, blur: 10 }}
              advanced={{ vignette: 0, gloss: 85, refraction: 90, detail: 60 }}
              onClick={handleClick}
              style={{ width: '100%', height: '100%' }}
            />
          </SloshErrorBoundary>
        </div>
      )}
    </div>
  );
}
