'use client';

import dynamic from 'next/dynamic';

const OriginPlushTile = dynamic(
  () => import('@/vendor/originkit/plush-tile.mjs'),
  { ssr: false }
);

interface PlushTileCardProps {
  background?: string;
}

export function PlushTileCard({ background = '#FFFFFF' }: PlushTileCardProps) {
  return (
    <div className="w-full h-[280px] rounded-[20px] overflow-hidden">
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
    </div>
  );
}
