'use client';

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

  return (
    <div
      style={{ width, height }}
      className="inline-flex items-center justify-center shrink-0 overflow-hidden"
    >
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
        advanced={{ vignette: 0, gloss: 95, refraction: 100 }}
        onClick={handleClick}
        style={{ width: '100%', height: '100%' }}
      />
    </div>
  );
}
