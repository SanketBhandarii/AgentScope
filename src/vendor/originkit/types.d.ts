declare module '@/vendor/originkit/tincture-slosh.mjs' {
  import type { CSSProperties, ComponentType } from 'react';
  const TinctureSlosh: ComponentType<{
    link?: string;
    label?: string;
    background?: string;
    textColor?: string;
    buttonWidth?: number;
    buttonHeight?: number;
    radius?: number;
    fade?: number;
    font?: { fontFamily?: string; fontWeight?: number; fontSize?: number };
    colors?: {
      mode?: 'mono' | 'gradient';
      dye?: string;
      dyes?: string[];
      base?: string;
    };
    reflection?: { intensity?: number; distance?: number; blur?: number };
    advanced?: {
      depth?: number;
      gloss?: number;
      refraction?: number;
      gradientSpan?: number;
      detail?: number;
      waveSpeed?: number;
      vignette?: number;
    };
    onClick?: () => void;
    style?: CSSProperties;
  }>;
  export default TinctureSlosh;
}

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
