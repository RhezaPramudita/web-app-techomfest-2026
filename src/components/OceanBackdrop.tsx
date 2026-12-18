'use client';

import { useEffect, useState } from 'react';

interface OceanBackdropProps {
  variant?: 'light' | 'dark' | 'auto';
}

const LIGHT_BUBBLES = [
  { size: 34, className: 'left-4 top-48 sm:left-8', delay: '0s' },
  { size: 20, className: 'left-14 top-64 hidden sm:block', delay: '1.1s' },
  { size: 30, className: 'right-5 top-44 sm:right-10', delay: '0.6s' },
  { size: 18, className: 'right-14 top-64 hidden md:block', delay: '1.8s' },
  { size: 26, className: 'left-6 bottom-36 hidden lg:block', delay: '2.2s' },
];

const DARK_BUBBLES = [
  { size: 36, className: 'left-10 top-52', delay: '0s' },
  { size: 22, className: 'left-24 top-72 hidden sm:block', delay: '1.2s' },
  { size: 32, className: 'right-12 top-56', delay: '0.7s' },
  { size: 20, className: 'right-24 bottom-56 hidden sm:block', delay: '1.7s' },
  { size: 26, className: 'left-20 bottom-44 hidden md:block', delay: '2.4s' },
];

export default function OceanBackdrop({ variant = 'auto' }: OceanBackdropProps) {
  const [autoDark, setAutoDark] = useState(false);

  useEffect(() => {
    if (variant !== 'auto') return undefined;
    const sync = () => setAutoDark(document.documentElement.classList.contains('dark'));
    sync();
    window.addEventListener('reda:theme-change', sync);
    return () => window.removeEventListener('reda:theme-change', sync);
  }, [variant]);

  const isDark = variant === 'dark' || (variant === 'auto' && autoDark);
  const bubbles = isDark ? DARK_BUBBLES : LIGHT_BUBBLES;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Coastal sunbeam caustic wash */}
      <div
        className="absolute -top-36 right-[-10%] h-[420px] w-[720px] rounded-full"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(18,58,92,0.42) 0%, rgba(11,35,58,0.14) 60%, rgba(6,17,27,0) 100%)'
            : 'radial-gradient(circle, rgba(200,228,247,0.5) 0%, rgba(227,241,250,0.2) 60%, rgba(244,248,251,0) 100%)',
        }}
      />

      {/* Floating glass sea bubbles in quiet margins */}
      {bubbles.map((bubble, idx) => (
        <svg
          key={idx}
          width={bubble.size}
          height={bubble.size}
          viewBox="0 0 40 40"
          fill="none"
          style={{ animationDelay: bubble.delay }}
          className={`animate-bubble absolute ${bubble.className}`}
        >
          <circle
            cx="20"
            cy="20"
            r="18"
            fill={isDark ? '#1A456B' : '#FFFFFF'}
            fillOpacity={isDark ? '0.24' : '0.52'}
            stroke={isDark ? '#7CC4E8' : '#7AB8DC'}
            strokeOpacity={isDark ? '0.45' : '0.55'}
            strokeWidth="1.5"
          />
          <path
            d="M11.5 16.5C12.5 12.2 15.8 9.8 19.5 9.5"
            stroke="#FFFFFF"
            strokeOpacity={isDark ? '0.55' : '0.92'}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle
            cx="26.5"
            cy="27.5"
            r="2.2"
            fill="#FFFFFF"
            fillOpacity={isDark ? '0.32' : '0.7'}
          />
        </svg>
      ))}

      {/* Back Ocean Wave */}
      <div className="animate-wave-back absolute inset-x-[-140px] bottom-0 h-[180px] sm:h-[220px]">
        <svg
          viewBox="0 0 1800 230"
          preserveAspectRatio="none"
          className="h-full w-full"
          fill="none"
        >
          <path
            d="M0 96C180 34 360 34 540 92C720 150 900 150 1080 86C1260 22 1440 28 1620 88C1710 118 1760 112 1800 96V230H0V96Z"
            fill={isDark ? '#102F4C' : '#C6E3F6'}
            fillOpacity={isDark ? '0.48' : '0.46'}
          />
          <path
            d="M0 96C180 34 360 34 540 92C720 150 900 150 1080 86C1260 22 1440 28 1620 88C1710 118 1760 112 1800 96"
            stroke="#FFFFFF"
            strokeOpacity={isDark ? '0.14' : '0.75'}
            strokeWidth="2"
          />
        </svg>
      </div>

      {/* Front Ocean Wave (counter-tide) */}
      <div className="animate-wave-front absolute inset-x-[-160px] bottom-0 h-[135px] sm:h-[170px]">
        <svg
          viewBox="0 0 1800 175"
          preserveAspectRatio="none"
          className="h-full w-full"
          fill="none"
        >
          <path
            d="M0 64C210 120 420 120 630 58C840 -4 1050 4 1260 66C1470 128 1640 110 1800 58V175H0V64Z"
            fill={isDark ? '#174066' : '#A9D5F0'}
            fillOpacity={isDark ? '0.40' : '0.34'}
          />
          <path
            d="M0 64C210 120 420 120 630 58C840 -4 1050 4 1260 66C1470 128 1640 110 1800 58"
            stroke="#FFFFFF"
            strokeOpacity={isDark ? '0.16' : '0.85'}
            strokeWidth="2"
          />
        </svg>
      </div>
    </div>
  );
}
