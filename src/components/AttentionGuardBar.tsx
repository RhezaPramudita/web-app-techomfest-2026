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
      document.title = 'Waktunya jeda 60 detik | Reda';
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
      ? 'border-[#F2B89B] bg-[#FFF2EA] text-[#B44318]'
      : evaluation.fragmentationScore >= 50
        ? 'border-[#E9C98A] bg-[#FEF6E4] text-[#8F4F06]'
        : 'border-[#B6E5DF] bg-[#E2F5F3] text-[#146C65]';

  const presetLabel =
    mode === 'normal'
      ? `${ATTENTION_PRESETS.normal.maxMinutes} mnt · ${ATTENTION_PRESETS.normal.maxSwitches} tab`
      : '15 dtk · 3 tab';

  return (
    <section
      aria-label="Sensor Fokus Temani Kerja"
      className="relative z-10 mx-auto w-full max-w-[1380px] px-4 py-2 sm:px-6 lg:px-10"
    >
      <div className="glass-card rounded-3xl px-4 py-3 sm:rounded-[28px] sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Turi mini avatar + Status / Description */}
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#CFE0EE] bg-[#E9F2F8]">
              <img
                src="/mascots/turi.svg"
                alt="Turi memantau fokus layar"
                width={26}
                height={26}
              />
            </div>

            {isActive ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B6E5DF] bg-[#E2F5F3] px-3 py-1 font-semibold text-[#146C65]">
                  <span
                    className="h-2 w-2 animate-pulse rounded-full bg-[#1FB5A3]"
                    aria-hidden="true"
                  />
                  Aktif
                </span>
                <span className="rounded-full border border-[#CFE0EE] bg-[#F4F8FB] px-3 py-1 font-medium tabular-nums text-[#0A2239]">
                  Durasi {formatDuration(elapsedSec)}
                </span>
                <span className="rounded-full border border-[#CFE0EE] bg-[#F4F8FB] px-3 py-1 font-medium tabular-nums text-[#47627A]">
                  {evaluation.recentSwitches}x pindah tab
                </span>
                <span
                  className={`rounded-full border px-3 py-1 font-semibold tabular-nums ${scoreBadgeClass}`}
                >
                  Fragmentasi {evaluation.fragmentationScore}%
                </span>
              </div>
            ) : (
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0A2239] sm:text-sm">
                  Sensor Fokus Temani Kerja
                  <span className="ml-2 hidden font-normal text-[#47627A] lg:inline">
                    Pantau durasi layar &amp; pindah tab secara lokal ({presetLabel})
                  </span>
                </p>
                <p className="text-[11px] text-[#47627A] lg:hidden">
                  Lokal di browser · Ambang {presetLabel}
                </p>
              </div>
            )}
          </div>

          {/* Right: Normal / Demo Cepat toggle + Mulai / Hentikan button */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Mode ambang sensor fokus"
              className="inline-flex items-center rounded-full border border-[#CFE0EE] bg-[#E9F2F8] p-1 text-xs"
            >
              <button
                type="button"
                onClick={() => handleModeChange('normal')}
                aria-pressed={mode === 'normal'}
                className={`min-h-[44px] sm:min-h-[36px] rounded-full px-3.5 py-1 font-medium transition ${
                  mode === 'normal'
                    ? 'bg-white text-[#0A2239] shadow-[0_2px_6px_rgba(10,41,71,0.08)]'
                    : 'text-[#47627A] hover:text-[#0A2239]'
                }`}
              >
                Normal
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('demo')}
                aria-pressed={mode === 'demo'}
                className={`min-h-[44px] sm:min-h-[36px] rounded-full px-3.5 py-1 font-medium transition ${
                  mode === 'demo'
                    ? 'bg-white text-[#1B6391] shadow-[0_2px_6px_rgba(10,41,71,0.08)]'
                    : 'text-[#47627A] hover:text-[#0A2239]'
                }`}
              >
                Demo Cepat
              </button>
            </div>

            <button
              type="button"
              onClick={handleToggle}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
                isActive
                  ? 'border border-[#B6E5DF] bg-[#E2F5F3] text-[#146C65] hover:bg-[#D4F0EC]'
                  : 'btn-embossed-sky text-[#0A2947]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  isActive ? 'animate-pulse bg-[#1FB5A3]' : 'bg-[#0A2947]'
                }`}
              />
              {isActive ? 'Hentikan Temani Kerja' : 'Mulai Temani Kerja'}
            </button>
          </div>
        </div>

        {isActive && evaluation.shouldIntervene && (
          <div
            role="status"
            className="glass-card-coral mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs"
          >
            <div className="space-y-0.5">
              <p className="font-display text-sm font-bold text-[#B44318]">
                Waktunya jeda 60 detik
              </p>
              <p className="text-[#0A2239]">
                {evaluation.reason === 'pindah_tab'
                  ? `Perpindahan tab tercatat ${evaluation.recentSwitches} kali dalam 10 menit terakhir, sehingga fokusmu mulai terpecah.`
                  : 'Durasi fokus nonstop sudah melewati batas aman. Lepaskan pandangan dari layar sejenak.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/tenang?autostart=1"
                onClick={handleResetCycle}
                className="btn-embossed-navy inline-flex min-h-[40px] items-center rounded-full px-4 py-2 text-xs font-semibold text-white"
              >
                Istirahat 60 Detik →
              </Link>
              <button
                type="button"
                onClick={handleResetCycle}
                className="chip-raised inline-flex min-h-[40px] items-center rounded-full px-3.5 py-2 text-xs font-medium text-[#47627A] hover:text-[#0A2239]"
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
