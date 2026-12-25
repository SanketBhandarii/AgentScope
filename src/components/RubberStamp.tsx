'use client';

import { motion } from 'framer-motion';

interface RubberStampProps {
  status: 'pass' | 'fail' | 'uncertain';
  stampKey: string;
}

export function RubberStamp({ status, stampKey }: RubberStampProps) {
  const isPass = status === 'pass';
  const isUncertain = status === 'uncertain';

  const color = isPass ? '#15803D' : isUncertain ? '#B45309' : '#DC2626';
  const label = isPass ? 'PASS' : isUncertain ? 'NO LOG' : 'FAIL';
  const subLabel = isPass ? 'VERIFIED' : isUncertain ? 'ABSTAINED' : 'REJECTED';

  return (
    <motion.div
      key={stampKey}
      initial={{ scale: 2.1, opacity: 0, rotate: -26 }}
      animate={{ scale: 1, opacity: 0.9, rotate: -12 }}
      transition={{ type: 'spring', stiffness: 320, damping: 20 }}
      className="pointer-events-none select-none absolute top-2.5 right-3 w-20 h-20"
      aria-hidden="true"
    >
      <svg viewBox="0 0 120 120" className="w-full h-full">
        <defs>
          <path
            id={`top-arc-${stampKey}`}
            d="M 22,60 A 38,38 0 1,1 98,60"
            fill="none"
          />
          <path
            id={`bot-arc-${stampKey}`}
            d="M 98,60 A 38,38 0 1,1 22,60"
            fill="none"
          />
        </defs>

        {/* Outer dashed stamp seal ring */}
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeDasharray="4 2"
        />
        <circle
          cx="60"
          cy="60"
          r="46"
          fill="none"
          stroke={color}
          strokeWidth="1.5"
        />

        {/* Curved perimeter stamp text */}
        <text
          fill={color}
          fontSize="8.5"
          fontWeight="700"
          letterSpacing="2.2"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          <textPath
            href={`#top-arc-${stampKey}`}
            startOffset="50%"
            textAnchor="middle"
          >
            AGENTSCOPE
          </textPath>
        </text>
        <text
          fill={color}
          fontSize="8.5"
          fontWeight="700"
          letterSpacing="2"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          <textPath
            href={`#bot-arc-${stampKey}`}
            startOffset="50%"
            textAnchor="middle"
          >
            {subLabel}
          </textPath>
        </text>

        {/* Center horizontal stamp banner */}
        <rect
          x="14"
          y="46"
          width="92"
          height="28"
          rx="4"
          fill="#FFFFFF"
          fillOpacity="0.92"
          stroke={color}
          strokeWidth="2.5"
        />
        <text
          x="60"
          y="65"
          textAnchor="middle"
          fill={color}
          fontSize="16"
          fontWeight="800"
          letterSpacing="2.5"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          {label}
        </text>
      </svg>
    </motion.div>
  );
}
