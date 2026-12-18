'use client';

import { useEffect, useRef, useState } from 'react';

export interface AudioOrbProps {
  mode: 'idle' | 'listening' | 'breathing';
  getEnergy?: () => number;
  breathScale?: number;
  mascot?: 'olo' | 'turi';
  size?: number;
  priority?: boolean;
}

export default function AudioOrb({
  mode,
  getEnergy,
  breathScale = 1,
  mascot = 'olo',
  size = 240,
  priority = false,
}: AudioOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const breathScaleRef = useRef(breathScale);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isDark, setIsDark] = useState(false);

  breathScaleRef.current = breathScale;

  useEffect(() => {
    const syncTheme = () => setIsDark(document.documentElement.classList.contains('dark'));
    syncTheme();
    window.addEventListener('reda:theme-change', syncTheme);
    return () => window.removeEventListener('reda:theme-change', syncTheme);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let smoothedEnergy = 0;
    const cx = size / 2;
    const cy = size / 2;

    const drawFrame = (timeMs: number) => {
      ctx.clearRect(0, 0, size, size);

      const rawEnergy = mode === 'listening' && getEnergy ? getEnergy() : 0;
      smoothedEnergy = smoothedEnergy * 0.8 + rawEnergy * 0.2;

      const t = timeMs / 1000;
      const idleWave = reducedMotion ? 0 : Math.sin(t * 1.25) * 0.03;
      const scaleFactor =
        mode === 'breathing'
          ? Math.max(0.7, Math.min(1.14, breathScaleRef.current))
          : mode === 'listening'
            ? 1 + smoothedEnergy * 0.12 + idleWave
            : 1 + idleWave;

      // Outer ocean ripple halo
      const outerR = size * 0.48 * scaleFactor;
      const outerGrad = ctx.createRadialGradient(cx, cy, outerR * 0.2, cx, cy, outerR);
      if (isDark) {
        if (mode === 'listening') {
          outerGrad.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
          outerGrad.addColorStop(0.65, 'rgba(45, 212, 191, 0.16)');
          outerGrad.addColorStop(1, 'rgba(6, 17, 27, 0)');
        } else if (mode === 'breathing') {
          outerGrad.addColorStop(0, 'rgba(45, 212, 191, 0.34)');
          outerGrad.addColorStop(0.68, 'rgba(56, 189, 248, 0.16)');
          outerGrad.addColorStop(1, 'rgba(6, 17, 27, 0)');
        } else {
          outerGrad.addColorStop(0, 'rgba(125, 211, 252, 0.28)');
          outerGrad.addColorStop(0.68, 'rgba(56, 189, 248, 0.12)');
          outerGrad.addColorStop(1, 'rgba(6, 17, 27, 0)');
        }
      } else if (mode === 'listening') {
        outerGrad.addColorStop(0, 'rgba(92, 188, 230, 0.44)');
        outerGrad.addColorStop(0.65, 'rgba(159, 216, 240, 0.24)');
        outerGrad.addColorStop(1, 'rgba(244, 248, 251, 0)');
      } else if (mode === 'breathing') {
        outerGrad.addColorStop(0, 'rgba(31, 181, 163, 0.36)');
        outerGrad.addColorStop(0.68, 'rgba(159, 216, 240, 0.22)');
        outerGrad.addColorStop(1, 'rgba(244, 248, 251, 0)');
      } else {
        outerGrad.addColorStop(0, 'rgba(159, 216, 240, 0.42)');
        outerGrad.addColorStop(0.68, 'rgba(220, 238, 249, 0.24)');
        outerGrad.addColorStop(1, 'rgba(244, 248, 251, 0)');
      }

      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.fillStyle = outerGrad;
      ctx.fill();

      // Concentric calm ocean ripple stroke
      const ringR = Math.min(size * 0.485, size * 0.46 * (0.98 + smoothedEnergy * 0.06));
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = isDark
        ? mode === 'listening'
          ? 'rgba(125, 211, 252, 0.5)'
          : 'rgba(125, 211, 252, 0.28)'
        : mode === 'listening'
          ? 'rgba(27, 99, 145, 0.38)'
          : 'rgba(142, 197, 227, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Secondary audio wave ring while actively listening
      if (mode === 'listening' && !reducedMotion) {
        const pulse = (t * 0.45) % 1;
        const rippleR = size * 0.36 + pulse * (size * 0.13);
        ctx.beginPath();
        ctx.arc(cx, cy, rippleR, 0, Math.PI * 2);
        ctx.strokeStyle = isDark
          ? `rgba(125, 211, 252, ${(1 - pulse) * (0.34 + smoothedEnergy * 0.25)})`
          : `rgba(27, 99, 145, ${(1 - pulse) * (0.28 + smoothedEnergy * 0.25)})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(0);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [getEnergy, isDark, mode, reducedMotion, size]);

  const innerSize = Math.round(size * 0.78);
  const mascotSize = Math.round(size * 0.62);
  const mascotSrc = mascot === 'turi' ? '/mascots/turi.svg' : '/mascots/olo.svg';
  const mascotAlt =
    mascot === 'turi'
      ? 'Turi si Penyu memandu napas tenang'
      : 'Olo si Axolotl siap mendengarkan curhatanmu';

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Embossed Ceramic-Glass Vessel holding Mascot */}
      <div
        className="relative flex items-center justify-center rounded-full border-2 transition-transform duration-200"
        style={{
          width: innerSize,
          height: innerSize,
          borderColor: isDark ? 'rgba(148, 197, 224, 0.26)' : 'rgba(255, 255, 255, 0.95)',
          transform:
            mode === 'breathing' && !reducedMotion
              ? `scale(${Math.max(0.8, Math.min(1.12, breathScale)).toFixed(3)})`
              : undefined,
          background: isDark
            ? mode === 'listening'
              ? 'linear-gradient(180deg, #163B5E 0%, #0B2034 100%)'
              : 'linear-gradient(180deg, #112C46 0%, #0A1B2C 100%)'
            : mode === 'listening'
              ? 'linear-gradient(180deg, #FFFFFF 0%, #DCEEF9 100%)'
              : 'linear-gradient(180deg, #FFFFFF 0%, #EDF5FB 100%)',
          boxShadow: isDark
            ? 'inset 0 2px 4px rgba(159,216,240,0.16), inset 0 -4px 8px rgba(0,0,0,0.45), 0 12px 28px -6px rgba(0,0,0,0.5)'
            : 'inset 0 2px 4px rgba(255,255,255,0.98), inset 0 -4px 8px rgba(10,41,71,0.08), 0 12px 28px -6px rgba(10,41,71,0.14)',
        }}
      >
        <img
          src={mascotSrc}
          alt={mascotAlt}
          width={mascotSize}
          height={mascotSize}
          fetchPriority={priority ? 'high' : undefined}
          className={mode === 'breathing' ? '' : 'animate-bob'}
        />
      </div>
    </div>
  );
}
