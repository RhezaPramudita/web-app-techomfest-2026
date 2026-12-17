'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import AudioOrb from '@/components/AudioOrb';
import {
  AMBIENT_SOUNDS,
  BREATHING_PATTERNS,
  getBreathingSnapshot,
} from '@/lib/breathing';
import {
  createAmbientSynth,
  getAudioContextState,
  playSoftChime,
  unlockAudioContext,
  type AmbientSynth,
} from '@/lib/audio-engine';
import {
  getBestRecoveryRecipe,
  loadStore,
  recordRecovery,
  type BestRecoveryRecipe,
} from '@/lib/storage';
import {
  parseBreathingParams,
  type AmbientSound,
  type BreathingPattern,
  type TriggerTag,
} from '@/lib/types';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function BreathingStudio() {
  const searchParams = useSearchParams();

  const [pattern, setPattern] = useState<BreathingPattern>('box');
  const [sound, setSound] = useState<AmbientSound>('none');
  const [volume, setVolume] = useState(0.5);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [linkedTriggers, setLinkedTriggers] = useState<TriggerTag[]>(['#Lainnya']);
  const [bestRecipe, setBestRecipe] = useState<BestRecoveryRecipe | null>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [extraCycles, setExtraCycles] = useState(0);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [savedOutcome, setSavedOutcome] = useState<'lebih_lega' | 'lumayan_tenang' | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  const synthRef = useRef<AmbientSynth | null>(null);
  const lastQueryRef = useRef<string | null>(null);
  const completionChimedRef = useRef(false);
  const lastTickRef = useRef<number>(0);

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setReducedMotion(mq.matches);
      const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);

  useEffect(() => {
    const synth = createAmbientSynth();
    synthRef.current = synth;
    return () => {
      synth.dispose();
      synthRef.current = null;
    };
  }, []);

  useEffect(() => {
    const queryKey = searchParams.toString();
    if (lastQueryRef.current === queryKey) return;
    lastQueryRef.current = queryKey;

    const store = loadStore();
    const rawSession = searchParams.get('session');
    const matchedSession = rawSession
      ? store.sessions.find((s) => s.id === rawSession)
      : undefined;
    const primaryTrigger = matchedSession?.analysis.triggers[0];
    const recipe = getBestRecoveryRecipe(store, primaryTrigger);

    const parsed = parseBreathingParams(
      {
        pattern: searchParams.get('pattern'),
        sound: searchParams.get('sound'),
        autostart: searchParams.get('autostart'),
        session: rawSession,
      },
      recipe ? { pattern: recipe.pattern, sound: recipe.sound } : undefined,
    );

    setBestRecipe(recipe);
    setPattern(parsed.pattern);
    setSound(parsed.sound);
    setSessionId(parsed.sessionId);
    setLinkedTriggers(
      matchedSession?.analysis.triggers.length
        ? matchedSession.analysis.triggers
        : ['#Lainnya'],
    );
    setElapsedSec(0);
    setExtraCycles(0);
    setSavedOutcome(null);
    completionChimedRef.current = false;

    if (parsed.autostart) {
      lastTickRef.current = Date.now();
      setIsRunning(true);
      if (parsed.sound !== 'none' && synthRef.current) {
        void synthRef.current.setSound(parsed.sound, 0.5).then(() => {
          if (getAudioContextState() !== 'running') {
            setNeedsAudioUnlock(true);
          }
        });
      }
    }
  }, [searchParams]);

  const snapshot = useMemo(
    () => getBreathingSnapshot(pattern, elapsedSec, extraCycles),
    [pattern, elapsedSec, extraCycles],
  );

  useEffect(() => {
    if (!isRunning) return undefined;

    lastTickRef.current = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const deltaSec = (now - lastTickRef.current) / 1000;
      lastTickRef.current = now;

      setElapsedSec((prev) => {
        const next = prev + deltaSec;
        const maxDuration =
          (BREATHING_PATTERNS[pattern].cycles + extraCycles) *
          BREATHING_PATTERNS[pattern].cycleDurationSec;
        if (next >= maxDuration) {
          setIsRunning(false);
          if (!completionChimedRef.current) {
            completionChimedRef.current = true;
            void playSoftChime();
          }
          return maxDuration;
        }
        return next;
      });
    }, 50);

    return () => clearInterval(timer);
  }, [extraCycles, isRunning, pattern]);

  const handleToggleRun = async () => {
    await unlockAudioContext();
    setNeedsAudioUnlock(false);

    if (snapshot.completed) {
      completionChimedRef.current = false;
      setElapsedSec(0);
      setExtraCycles(0);
      setSavedOutcome(null);
      lastTickRef.current = Date.now();
      setIsRunning(true);
      if (sound !== 'none') {
        await synthRef.current?.setSound(sound, volume);
      }
      return;
    }

    if (isRunning) {
      setIsRunning(false);
    } else {
      lastTickRef.current = Date.now();
      setIsRunning(true);
      if (sound !== 'none') {
        await synthRef.current?.setSound(sound, volume);
      }
    }
  };

  const handleReset = () => {
    setIsRunning(false);
    setElapsedSec(0);
    setExtraCycles(0);
    setSavedOutcome(null);
    completionChimedRef.current = false;
  };

  const handleSelectPattern = (nextPattern: BreathingPattern) => {
    setPattern(nextPattern);
    setIsRunning(false);
    setElapsedSec(0);
    setExtraCycles(0);
    setSavedOutcome(null);
    completionChimedRef.current = false;
  };

  const handleSelectSound = async (nextSound: AmbientSound) => {
    setSound(nextSound);
    await unlockAudioContext();
    setNeedsAudioUnlock(false);
    await synthRef.current?.setSound(nextSound, volume);
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    synthRef.current?.setVolume(nextVol);
  };

  const handleUnlockAudio = async () => {
    await unlockAudioContext();
    await synthRef.current?.setSound(sound, volume);
    setNeedsAudioUnlock(false);
  };

  const handleExtraCycle = async () => {
    await unlockAudioContext();
    completionChimedRef.current = false;
    setSavedOutcome(null);
    setExtraCycles((prev) => prev + 1);
    lastTickRef.current = Date.now();
    setIsRunning(true);
  };

  const handleCheckIn = (outcome: 'lebih_lega' | 'lumayan_tenang') => {
    const updatedStore = recordRecovery({
      sessionId,
      triggers: linkedTriggers,
      pattern,
      sound,
      outcome,
    });
    setBestRecipe(getBestRecoveryRecipe(updatedStore, linkedTriggers[0]));
    setSavedOutcome(outcome);
    synthRef.current?.stop();
  };

  const patternConfig = BREATHING_PATTERNS[pattern];
  const orbScale = reducedMotion ? 0.96 : snapshot.breathScale;
  const ringCircumference = 2 * Math.PI * 116;
  const ringDashOffset = ringCircumference * (1 - snapshot.overallProgress);

  return (
    <div className="mx-auto w-full max-w-[1380px] px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#146C65]">
            Ruang Reda · Relaksasi 60 Detik
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0A2239] sm:text-4xl">
            Turunkan ritme napasmu sejenak
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[#47627A]">
            Panduan napas visual bersama Turi dan suara ambient prosedural langsung di browser tanpa mengunduh audio eksternal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            href="/"
            className="chip-raised inline-flex min-h-[44px] items-center rounded-full px-4 py-2 font-medium text-[#0A2239]"
          >
            ← Curhat
          </Link>
          <Link
            href="/radar"
            className="chip-raised inline-flex min-h-[44px] items-center rounded-full px-4 py-2 font-medium text-[#0A2239]"
          >
            Radar Burnout →
          </Link>
        </div>
      </div>

      {needsAudioUnlock && sound !== 'none' && (
        <div className="glass-card-link mb-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl px-5 py-4 text-sm">
          <p className="text-[#0A2239]">
            Timer napas sudah berjalan. Browser menahan pemutaran suara otomatis, jadi ketuk tombol di kanan untuk menyalakan suara ambient.
          </p>
          <button
            type="button"
            onClick={handleUnlockAudio}
            className="btn-embossed-navy inline-flex min-h-[44px] items-center rounded-full px-5 py-2 text-xs font-semibold text-white"
          >
            Aktifkan Suara
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.18fr_0.82fr]">
        {/* Panel Lingkaran Napas Utama */}
        <section className="glass-card flex flex-col items-center justify-between rounded-[32px] p-6 text-center sm:p-8">
          <div className="flex w-full flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#47627A]">
            <span className="rounded-full border border-[#CFE0EE] bg-[#F4F8FB] px-3 py-1">
              Siklus {snapshot.cycleIndex} dari {snapshot.totalCycles}
            </span>
            <span className="rounded-full border border-[#CFE0EE] bg-[#F4F8FB] px-3 py-1 tabular-nums text-[#0A2239]">
              Sisa {formatClock(snapshot.remainingTotalSec)}
            </span>
          </div>

          <div className="relative my-6 flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72">
            {/* Ring progress keseluruhan */}
            <svg
              viewBox="0 0 256 256"
              className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="128"
                cy="128"
                r="116"
                fill="none"
                stroke="#DCE9F2"
                strokeWidth="6"
              />
              <circle
                cx="128"
                cy="128"
                r="116"
                fill="none"
                stroke="#1FB5A3"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
                className="transition-[stroke-dashoffset] duration-150 ease-linear"
              />
            </svg>

            <AudioOrb
              mode="breathing"
              mascot="turi"
              breathScale={orbScale}
              size={208}
            />
          </div>

          {/* Crisp Phase & Countdown Readout */}
          <div className="mb-3 inline-flex items-center gap-3 rounded-full border border-[#B6E5DF] bg-[#E2F5F3]/90 px-5 py-2">
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#146C65]">
              {snapshot.completed
                ? 'Selesai'
                : isRunning || elapsedSec > 0
                  ? snapshot.phase.label
                  : 'Siap'}
            </span>
            <span className="h-4 w-px bg-[#B6E5DF]" aria-hidden="true" />
            <span className="font-display text-2xl font-extrabold tabular-nums text-[#0A2239]">
              {snapshot.completed
                ? '✓'
                : isRunning || elapsedSec > 0
                  ? `${snapshot.phaseRemainingSec} dtk`
                  : formatClock(patternConfig.totalDurationSec)}
            </span>
          </div>

          <div className="min-h-[3.5rem] max-w-lg space-y-1">
            <p className="font-display text-lg font-bold text-[#0A2239]">
              {snapshot.completed
                ? 'Satu putaran napas selesai. Tubuhmu baru saja mendapat jeda.'
                : isRunning || elapsedSec > 0
                  ? snapshot.phase.hint
                  : patternConfig.description}
            </p>
            <p className="text-xs font-medium text-[#47627A]">
              {patternConfig.name} · {patternConfig.badgeLabel}
            </p>
          </div>

          {!snapshot.completed ? (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleToggleRun}
                className="btn-embossed-navy inline-flex min-h-[48px] items-center rounded-full px-7 py-3 text-sm font-semibold text-white"
              >
                {isRunning ? 'Jeda' : elapsedSec > 0 ? 'Lanjutkan' : 'Mulai Napas'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={elapsedSec === 0 && !isRunning}
                className="chip-raised inline-flex min-h-[48px] items-center rounded-full px-5 py-3 text-sm font-medium text-[#47627A] hover:text-[#0A2239] disabled:opacity-45"
              >
                Ulang
              </button>
            </div>
          ) : (
            <div className="glass-card-seafoam mt-6 w-full rounded-3xl p-5 text-left">
              {savedOutcome === null ? (
                <div className="space-y-3">
                  <p className="font-display text-base font-bold text-[#0A2239]">
                    Bagaimana rasanya setelah jeda ini?
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleCheckIn('lebih_lega')}
                      className="btn-embossed-navy inline-flex min-h-[44px] items-center rounded-full px-5 py-2 text-xs font-semibold text-white"
                    >
                      Lebih lega
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCheckIn('lumayan_tenang')}
                      className="btn-embossed-sky inline-flex min-h-[44px] items-center rounded-full px-5 py-2 text-xs font-semibold text-[#0A2947]"
                    >
                      Lumayan tenang
                    </button>
                    <button
                      type="button"
                      onClick={handleExtraCycle}
                      className="chip-raised inline-flex min-h-[44px] items-center rounded-full px-4 py-2 text-xs font-medium text-[#0A2239]"
                    >
                      Ulangi 1 putaran
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-sm font-bold text-[#146C65]">
                      Tercatat sebagai{' '}
                      {savedOutcome === 'lebih_lega' ? '"Lebih lega"' : '"Lumayan tenang"'}
                    </p>
                    <p className="text-xs text-[#47627A]">
                      Kombinasi ini disimpan ke Resep Pemulihan Pribadimu.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="chip-raised inline-flex min-h-[40px] items-center rounded-full px-4 py-2 text-xs font-medium text-[#0A2239]"
                    >
                      Sesi Lagi
                    </button>
                    <Link
                      href="/radar"
                      className="btn-embossed-navy inline-flex min-h-[40px] items-center rounded-full px-4 py-2 text-xs font-semibold text-white"
                    >
                      Lihat di Radar →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Panel Konfigurasi Pola Napas & Suara Ambient */}
        <aside className="space-y-5">
          <div className="glass-card rounded-[28px] p-5 sm:p-6">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0A2239]">Pola Napas</h2>
              {bestRecipe && (
                <span className="rounded-full border border-[#B6E5DF] bg-[#E2F5F3] px-2.5 py-1 text-[11px] font-semibold text-[#146C65]">
                  Andalanmu: {bestRecipe.pattern === 'box' ? 'Box' : '4-7-8'}
                </span>
              )}
            </div>
            <div className="space-y-2.5">
              {(['box', '478'] as const).map((key) => {
                const cfg = BREATHING_PATTERNS[key];
                const selected = pattern === key;
                const isFavorite = bestRecipe?.pattern === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectPattern(key)}
                    aria-pressed={selected}
                    className={`w-full rounded-2xl border p-4 text-left transition ${
                      selected
                        ? 'border-[#1B6391] bg-[#DCEEF9]/85 shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.9)]'
                        : 'border-[#CFE0EE] bg-[#F4F8FB]/90 hover:border-[#9FD8F0] hover:bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#0A2239]">
                        {cfg.name}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isFavorite && (
                          <span className="rounded-full border border-[#B6E5DF] bg-[#E2F5F3] px-2 py-0.5 text-[10px] font-semibold text-[#146C65]">
                            Andalanmu
                          </span>
                        )}
                        <span className="text-[11px] font-medium text-[#47627A]">
                          {cfg.badgeLabel}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#47627A]">
                      {cfg.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="glass-card rounded-[28px] p-5 sm:p-6">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0A2239]">
                Suara Ambient Prosedural
              </h2>
              <span className="rounded-full border border-[#CFE0EE] bg-[#F4F8FB] px-2.5 py-0.5 text-[11px] font-medium text-[#47627A]">
                Web Audio API
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {AMBIENT_SOUNDS.map((item) => {
                const selected = sound === item.id;
                const isFavorite =
                  item.id !== 'none' && bestRecipe?.sound === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSound(item.id)}
                    aria-pressed={selected}
                    className={`min-h-[68px] rounded-2xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-[#1B6391] bg-[#DCEEF9]/85 shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.9)]'
                        : 'border-[#CFE0EE] bg-[#F4F8FB]/90 hover:border-[#9FD8F0] hover:bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="text-xs font-bold text-[#0A2239]">
                        {item.label}
                      </span>
                      {isFavorite && (
                        <span className="rounded-full border border-[#B6E5DF] bg-[#E2F5F3] px-1.5 py-0.5 text-[10px] font-semibold text-[#146C65]">
                          Andalanmu
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-[#47627A]">{item.subtitle}</p>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#47627A]">
                <label htmlFor="ambient-volume">Volume Suara Latar</label>
                <span className="tabular-nums text-[#0A2239]">
                  {Math.round(volume * 100)}%
                </span>
              </div>
              <input
                id="ambient-volume"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                disabled={sound === 'none'}
                className="w-full accent-[#1B6391] disabled:opacity-40"
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
