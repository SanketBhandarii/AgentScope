'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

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
  variant = 'blue',
  height = 44,
}: TinctureSloshButtonProps) {
  const router = useRouter();
  const [pos, setPos] = useState({ x: 50, y: 50 });
  const [hovered, setHovered] = useState(false);

  const isHero = height >= 50;

  const baseStyles =
    variant === 'light'
      ? 'bg-[#F0EEEB] text-[#171717] hover:bg-[#E7E4DE]'
      : variant === 'dark'
        ? 'bg-[#111111] text-white hover:bg-[#1F1F1D]'
        : 'bg-[#2F54EB] text-white hover:bg-[#2445CE]';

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

  function handleMouseMove(e: React.MouseEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setPos({ x, y });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onMouseMove={handleMouseMove}
      className={`relative overflow-hidden cursor-pointer inline-flex items-center justify-center shrink-0 font-medium transition-all duration-200 active:scale-[0.98] ${
        isHero
          ? 'h-12 px-7 rounded-[12px] text-[15px]'
          : 'h-9 px-4 rounded-[9px] text-[13.5px]'
      } ${baseStyles}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: hovered ? 1 : 0,
          background:
            variant === 'light'
              ? `radial-gradient(120px circle at ${pos.x}% ${pos.y}%, rgba(56, 189, 248, 0.25), rgba(244, 143, 177, 0.16) 45%, transparent 75%)`
              : `radial-gradient(130px circle at ${pos.x}% ${pos.y}%, rgba(56, 189, 248, 0.35), rgba(244, 143, 177, 0.22) 45%, transparent 75%)`,
        }}
      />
      <span className="relative z-10 whitespace-nowrap">{label}</span>
    </button>
  );
}
