'use client';

import React, { Component, useSyncExternalStore } from 'react';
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
  width = 200,
  height = 56,
}: TinctureSloshButtonProps) {
  const router = useRouter();
  const webgl2Ready = useSyncExternalStore(
    emptySubscribe,
    getWebgl2Snapshot,
    () => false
  );

  const colors =
    variant === 'light'
      ? {
          mode: 'gradient' as const,
          base: '#E0F2FE',
          dyes: ['#38BDF8', '#F48FB1', '#FBBF24', '#2F54EB'],
        }
      : variant === 'dark'
        ? {
            mode: 'gradient' as const,
            base: '#171717',
            dyes: ['#38BDF8', '#F48FB1', '#FBBF24', '#818CF8'],
          }
        : {
            mode: 'gradient' as const,
            base: '#2F54EB',
            dyes: ['#38BDF8', '#F48FB1', '#FBBF24', '#A78BFA'],
          };

  const textColor = variant === 'light' ? '#111111' : '#FFFFFF';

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
      style={{ width, height }}
      className={`cursor-pointer inline-flex items-center justify-center rounded-full text-[14px] font-semibold transition-colors ${
        variant === 'light'
          ? 'bg-[#E0F2FE] text-[#111111] hover:bg-[#BAE6FD]'
          : variant === 'dark'
            ? 'bg-[#171717] text-white hover:bg-[#262626]'
            : 'bg-[#2F54EB] text-white hover:bg-[#2445CE]'
      }`}
    >
      {label}
    </button>
  );

  if (!webgl2Ready) {
    return fallbackButton;
  }

  return (
    <div
      style={{ width, height }}
      className="inline-flex items-center justify-center shrink-0 overflow-hidden cursor-pointer"
    >
      <SloshErrorBoundary fallback={fallbackButton}>
        <OriginTinctureSlosh
          label={label}
          background={background}
          textColor={textColor}
          buttonWidth={2300}
          buttonHeight={560}
          radius={190}
          fade={2.5}
          font={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 600 }}
          colors={colors}
          reflection={{ intensity: 0, distance: 0, blur: 10 }}
          advanced={{ vignette: 0, gloss: 95, refraction: 100, detail: 60 }}
          onClick={handleClick}
          style={{ width: '100%', height: '100%' }}
        />
      </SloshErrorBoundary>
    </div>
  );
}
