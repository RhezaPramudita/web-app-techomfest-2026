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
        return Math.min(next, maxDuration);
      });
    }, 50);

    return () => clearInterval(timer);
  }, [extraCycles, isRunning, pattern]);

  useEffect(() => {
    if (!snapshot.completed) return;
    if (isRunning) setIsRunning(false);
    if (!completionChimedRef.current) {
      completionChimedRef.current = true;
      void playSoftChime();
    }
  }, [isRunning, snapshot.completed]);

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
    recordRecovery({
      sessionId,
      triggers: linkedTriggers,
      pattern,
      sound,
      outcome,
    });
    setSavedOutcome(outcome);
    synthRef.current?.stop();
  };

  const patternConfig = BREATHING_PATTERNS[pattern];
  const orbScale = reducedMotion ? 0.96 : snapshot.breathScale;
  const ringCircumference = 2 * Math.PI * 116;
  const ringDashOffset = ringCircumference * (1 - snapshot.overallProgress);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-2 sm:px-6">
      <div className="mb-5 flex flex-col items-center space-y-3 text-center">
        <div className="space-y-0.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#146C65]">
            Ruang Reda · Relaksasi 60 Detik
          </p>
          <h1 className="font-display text-balance text-2xl font-extrabold tracking-tight text-[#0A2239] sm:text-3xl">
            Turunkan ritme napasmu sejenak
          </h1>
        </div>

        {/* Pola Napas Toggle (selaras dengan toggle Suara | Ketik) */}
        <div
          role="tablist"
          aria-label="Pilih pola napas"
          className="chip-raised inline-flex flex-wrap items-center justify-center gap-1 rounded-full p-1"
        >
          {(['box', '478'] as const).map((key) => {
            const cfg = BREATHING_PATTERNS[key];
            const selected = pattern === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => handleSelectPattern(key)}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-5 py-1.5 text-xs font-medium transition sm:text-sm ${
                  selected
                    ? 'btn-embossed-navy text-white'
                    : 'text-[#47627A] hover:text-[#0A2239]'
                }`}
              >
                <span>{cfg.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {needsAudioUnlock && sound !== 'none' && (
        <div className="glass-card-link mb-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs">
          <p className="text-[#0A2239]">
            Browser menahan pemutaran suara otomatis — ketuk tombol di kanan untuk menyalakan suara latar.
          </p>
          <button
            type="button"
            onClick={handleUnlockAudio}
            className="btn-embossed-navy inline-flex min-h-[36px] items-center rounded-full px-4 py-1.5 text-xs font-semibold text-white"
          >
            Aktifkan Suara
          </button>
        </div>
      )}

      <div className="space-y-4">
        {/* Panel Lingkaran Napas Utama (Horizontal landscape selaras dengan kartu Olo) */}
        <section className="glass-card flex flex-col items-center gap-6 rounded-[28px] p-6 text-center sm:flex-row sm:px-9 sm:py-7 sm:text-left">
          <div className="relative flex h-48 w-48 shrink-0 items-center justify-center sm:h-52 sm:w-52">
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
              size={160}
            />
          </div>

          <div className="flex flex-1 flex-col items-center space-y-3.5 sm:items-start">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-[#B6E5DF] bg-[#E2F5F3]/90 px-4 py-1">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#146C65]">
                  {snapshot.completed
                    ? 'Selesai'
                    : isRunning || elapsedSec > 0
                      ? snapshot.phase.label
                      : 'Siap'}
                </span>
                <span className="h-3.5 w-px bg-[#B6E5DF]" aria-hidden="true" />
                <span className="font-display text-lg font-extrabold tabular-nums text-[#0A2239]">
                  {snapshot.completed
                    ? '✓'
                    : isRunning || elapsedSec > 0
                      ? `${snapshot.phaseRemainingSec} dtk`
                      : formatClock(patternConfig.totalDurationSec)}
                </span>
              </div>

              <span className="rounded-full border border-[#CFE0EE] bg-[#F4F8FB] px-3 py-1 text-xs font-medium tabular-nums text-[#47627A]">
                Siklus {snapshot.cycleIndex}/{snapshot.totalCycles} · Sisa {formatClock(snapshot.remainingTotalSec)}
              </span>
            </div>

            <div className="space-y-1">
              <p className="font-display text-balance text-lg font-bold leading-snug text-[#0A2239] sm:text-xl">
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
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1 sm:justify-start">
                <button
                  type="button"
                  onClick={handleToggleRun}
                  className="btn-embossed-navy inline-flex min-h-[44px] items-center rounded-full px-7 py-2.5 text-sm font-semibold text-white"
                >
                  {isRunning ? 'Jeda' : elapsedSec > 0 ? 'Lanjutkan' : 'Mulai Napas'}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={elapsedSec === 0 && !isRunning}
                  className="chip-raised inline-flex min-h-[44px] items-center rounded-full px-5 py-2.5 text-sm font-medium text-[#47627A] hover:text-[#0A2239] disabled:opacity-45"
                >
                  Ulang
                </button>
              </div>
            ) : (
              <div className="glass-card-seafoam w-full rounded-2xl p-4 text-left">
                {savedOutcome === null ? (
                  <div className="space-y-2.5">
                    <p className="font-display text-sm font-bold text-[#0A2239]">
                      Bagaimana rasanya setelah jeda ini?
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleCheckIn('lebih_lega')}
                        className="btn-embossed-navy inline-flex min-h-[40px] items-center rounded-full px-4 py-1.5 text-xs font-semibold text-white"
                      >
                        Lebih lega
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCheckIn('lumayan_tenang')}
                        className="btn-embossed-sky inline-flex min-h-[40px] items-center rounded-full px-4 py-1.5 text-xs font-semibold text-[#0A2947]"
                      >
                        Lumayan tenang
                      </button>
                      <button
                        type="button"
                        onClick={handleExtraCycle}
                        className="chip-raised inline-flex min-h-[40px] items-center rounded-full px-3.5 py-1.5 text-xs font-medium text-[#0A2239]"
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
                        className="chip-raised inline-flex min-h-[38px] items-center rounded-full px-3.5 py-1.5 text-xs font-medium text-[#0A2239]"
                      >
                        Sesi Lagi
                      </button>
                      <Link
                        href="/radar"
                        className="btn-embossed-navy inline-flex min-h-[38px] items-center rounded-full px-4 py-1.5 text-xs font-semibold text-white"
                      >
                        Lihat di Radar →
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Panel Suara Ambient Prosedural */}
        <aside>
          <div className="glass-card rounded-[24px] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-sm font-bold text-[#0A2239]">
                Suara Ambient
              </h2>

              <div className="flex items-center gap-2.5 text-xs font-medium text-[#47627A]">
                <label htmlFor="ambient-volume" className="shrink-0">
                  Volume
                </label>
                <input
                  id="ambient-volume"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  disabled={sound === 'none'}
                  className="w-28 accent-[#1B6391] disabled:opacity-40 sm:w-36"
                />
                <span className="w-8 text-right tabular-nums text-[#0A2239]">
                  {Math.round(volume * 100)}%
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {AMBIENT_SOUNDS.map((item) => {
                const selected = sound === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSound(item.id)}
                    aria-pressed={selected}
                    className={`rounded-2xl border px-3 py-2.5 text-left transition ${
                      selected
                        ? 'border-[#1B6391] bg-[#DCEEF9]/85 shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.9)]'
                        : 'border-[#CFE0EE] bg-[#F4F8FB]/90 hover:border-[#9FD8F0] hover:bg-white'
                    }`}
                  >
                    <span className="block text-xs font-bold text-[#0A2239]">
                      {item.label}
                    </span>
                    <p className="mt-0.5 text-[11px] text-[#47627A]">{item.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
