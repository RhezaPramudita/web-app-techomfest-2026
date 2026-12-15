'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ATTENTION_PRESETS,
  evaluateAttention,
  pruneSwitchTimestamps,
  type AttentionMode,
} from '@/lib/attention-guard';
import { playSoftChime, unlockAudioContext } from '@/lib/audio-engine';

function formatDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function AttentionGuardBar() {
  const [isActive, setIsActive] = useState(false);
  const [mode, setMode] = useState<AttentionMode>('normal');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [switchTimestamps, setSwitchTimestamps] = useState<number[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const originalTitleRef = useRef<string | null>(null);
  const chimedThisCycleRef = useRef(false);

  const evaluation = useMemo(() => {
    if (!isActive) {
      return {
        recentSwitches: 0,
        fragmentationScore: 0,
        shouldIntervene: false,
      };
    }
    return evaluateAttention({
      elapsedSec,
      switchTimestamps,
      now: nowMs,
      mode,
    });
  }, [elapsedSec, isActive, mode, nowMs, switchTimestamps]);

  const restoreTitle = () => {
    if (typeof document !== 'undefined' && originalTitleRef.current !== null) {
      document.title = originalTitleRef.current;
      originalTitleRef.current = null;
    }
  };

  useEffect(() => {
    if (!isActive) return undefined;

    const interval = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      setElapsedSec((prev) => prev + 1);
      setSwitchTimestamps((prev) => pruneSwitchTimestamps(prev, current));
    }, 1000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        const current = Date.now();
        setNowMs(current);
        setSwitchTimestamps((prev) => [...pruneSwitchTimestamps(prev, current), current]);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isActive]);

  useEffect(() => {
    if (!isActive || !evaluation.shouldIntervene) {
      restoreTitle();
      return;
    }

    if (typeof document !== 'undefined') {
      if (originalTitleRef.current === null) {
        originalTitleRef.current = document.title;
      }
      document.title = 'Waktunya jeda 60 detik — Reda';
    }

    if (!chimedThisCycleRef.current) {
      chimedThisCycleRef.current = true;
      void playSoftChime();
    }
  }, [evaluation.shouldIntervene, isActive]);

  useEffect(() => {
    return () => {
      restoreTitle();
    };
  }, []);

  const handleToggle = async () => {
    if (isActive) {
      setIsActive(false);
      setElapsedSec(0);
      setSwitchTimestamps([]);
      chimedThisCycleRef.current = false;
      restoreTitle();
      return;
    }

    await unlockAudioContext();
    const current = Date.now();
    setNowMs(current);
    setElapsedSec(0);
    setSwitchTimestamps([]);
    chimedThisCycleRef.current = false;
    setIsActive(true);
  };

  const handleResetCycle = () => {
    const current = Date.now();
    setNowMs(current);
    setElapsedSec(0);
    setSwitchTimestamps([]);
    chimedThisCycleRef.current = false;
    restoreTitle();
  };

  const handleModeChange = (nextMode: AttentionMode) => {
    setMode(nextMode);
    if (isActive) {
      const current = Date.now();
      setNowMs(current);
      setElapsedSec(0);
      setSwitchTimestamps([]);
      chimedThisCycleRef.current = false;
      restoreTitle();
    }
  };

  const scoreBadgeClass =
    evaluation.fragmentationScore >= 80
      ? 'border-[#FB7185]/40 bg-[#FB7185]/15 text-[#FB7185]'
      : evaluation.fragmentationScore >= 50
        ? 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]'
        : 'border-[#2DD4BF]/35 bg-[#2DD4BF]/12 text-[#2DD4BF]';

  const presetLabel =
    mode === 'normal'
      ? `${ATTENTION_PRESETS.normal.maxMinutes} mnt · ${ATTENTION_PRESETS.normal.maxSwitches} tab`
      : '15 dtk · 3 tab';

  return (
    <section
      aria-label="Sensor Fokus Temani Kerja"
      className="border-b border-[rgba(148,197,224,0.12)] bg-[#0A1723]/90 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-2.5 px-4 py-2.5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleToggle}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                isActive
                  ? 'border-[#2DD4BF]/50 bg-[#2DD4BF]/15 text-[#2DD4BF] hover:bg-[#2DD4BF]/25'
                  : 'border-[rgba(148,197,224,0.2)] bg-[#0E1C29] text-[#EEF5FA] hover:border-[#38BDF8]/50'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isActive ? 'animate-pulse bg-[#2DD4BF]' : 'bg-[#94A9BC]'
                }`}
              />
              {isActive ? 'Hentikan Temani Kerja' : 'Mulai Temani Kerja'}
            </button>

            <div
              role="group"
              aria-label="Mode ambang sensor fokus"
              className="inline-flex items-center rounded-full border border-[rgba(148,197,224,0.14)] bg-[#07111A]/80 p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => handleModeChange('normal')}
                className={`rounded-full px-2.5 py-1 transition ${
                  mode === 'normal'
                    ? 'bg-[#0E1C29] font-medium text-[#EEF5FA]'
                    : 'text-[#94A9BC] hover:text-[#EEF5FA]'
                }`}
              >
                Normal
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('demo')}
                className={`rounded-full px-2.5 py-1 transition ${
                  mode === 'demo'
                    ? 'bg-[#38BDF8]/20 font-medium text-[#38BDF8]'
                    : 'text-[#94A9BC] hover:text-[#EEF5FA]'
                }`}
              >
                Demo Cepat
              </button>
            </div>

            <span className="hidden text-[11px] text-[#94A9BC] md:inline">
              Ambang: {presetLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {isActive ? (
              <>
                <span className="rounded-full border border-[rgba(148,197,224,0.14)] bg-[#0E1C29] px-2.5 py-1 tabular-nums text-[#EEF5FA]">
                  Durasi {formatDuration(elapsedSec)}
                </span>
                <span className="rounded-full border border-[rgba(148,197,224,0.14)] bg-[#0E1C29] px-2.5 py-1 tabular-nums text-[#94A9BC]">
                  {evaluation.recentSwitches}x pindah tab
                </span>
                <span
                  className={`rounded-full border px-2.5 py-1 font-medium tabular-nums ${scoreBadgeClass}`}
                >
                  Fragmentasi {evaluation.fragmentationScore}%
                </span>
              </>
            ) : (
              <span className="text-xs text-[#94A9BC]">
                Pantau durasi layar &amp; pindah tab secara lokal di browser.
              </span>
            )}
          </div>
        </div>

        {isActive && evaluation.shouldIntervene && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#EEF5FA]"
          >
            <div className="space-y-0.5">
              <p className="font-semibold text-[#F59E0B]">
                Waktunya jeda 60 detik
              </p>
              <p className="text-[#EEF5FA]/90">
                {evaluation.reason === 'pindah_tab'
                  ? `Perpindahan tab tercatat ${evaluation.recentSwitches} kali dalam 10 menit terakhir — fokusmu mulai terpecah.`
                  : 'Durasi fokus nonstop sudah melewati batas aman — lepaskan pandangan dari layar sejenak.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/tenang?autostart=1"
                onClick={handleResetCycle}
                className="rounded-lg bg-[#2DD4BF] px-3 py-1.5 font-semibold text-[#07111A] transition hover:bg-[#5EEAD4]"
              >
                Istirahat 60 Detik →
              </Link>
              <button
                type="button"
                onClick={handleResetCycle}
                className="rounded-lg border border-[rgba(148,197,224,0.2)] px-3 py-1.5 text-[#94A9BC] transition hover:text-[#EEF5FA]"
              >
                Tutup &amp; Reset
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
