declare module '@/vendor/originkit/plush-tile.mjs' {
  import type { CSSProperties, ComponentType } from 'react';
  const PlushTile: ComponentType<{
    image?: string | { src: string };
    artwork?: { fit?: 'contain' | 'cover'; size?: number; offsetY?: number };
    background?: string;
    furColor?: string;
    fur?: {
      density?: number;
      length?: number;
      lift?: number;
      frizz?: number;
      flow?: 'art' | 'down' | 'out';
    };
    scale?: number;
    radius?: number;
    puff?: number;
    breeze?: number;
    entrance?: { animate?: boolean; delay?: number; duration?: number };
    advanced?: { shadow?: number; glow?: number };
    style?: CSSProperties;
  }>;
  export default PlushTile;
}
