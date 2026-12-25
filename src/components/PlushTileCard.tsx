'use client';

import React, { Component, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';

const OriginPlushTile = dynamic(
  () => import('@/vendor/originkit/plush-tile.mjs'),
  { ssr: false }
);

interface PlushTileCardProps {
  background?: string;
}

class TileErrorBoundary extends Component<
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

function PlushTileFallback() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-[#F3F1EC] rounded-[20px] p-6">
      <img
        src="/images/image_1.png"
        alt="AgentScope preview"
        className="max-h-full w-auto object-contain rounded-[14px]"
      />
    </div>
  );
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

export function PlushTileCard({ background = '#FFFFFF' }: PlushTileCardProps) {
  const webgl2Ready = useSyncExternalStore(
    emptySubscribe,
    getWebgl2Snapshot,
    () => false
  );

  if (!webgl2Ready) {
    return (
      <div className="w-full h-[280px] rounded-[20px] overflow-hidden">
        <PlushTileFallback />
      </div>
    );
  }

  return (
    <div className="w-full h-[280px] rounded-[20px] overflow-hidden">
      <TileErrorBoundary fallback={<PlushTileFallback />}>
        <OriginPlushTile
          image="/images/agentscope-mark.svg"
          artwork={{ fit: 'contain', size: 84, offsetY: 0 }}
          background={background}
          furColor="#F3F1EC"
          scale={92}
          radius={42}
          puff={5}
          breeze={3}
          fur={{ density: 5, length: 6, lift: 5, frizz: 6, flow: 'art' }}
          entrance={{ animate: true, delay: 0.1, duration: 1.2 }}
          advanced={{ shadow: 0, glow: 20 }}
          style={{ width: '100%', height: '100%' }}
        />
      </TileErrorBoundary>
    </div>
  );
}
