'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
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
  const orbScale = reducedMotion ? 0.85 : snapshot.breathScale;
  const ringCircumference = 2 * Math.PI * 108;
  const ringDashOffset = ringCircumference * (1 - snapshot.overallProgress);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#2DD4BF]">
            Ruang Reda · Relaksasi 60 Detik
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#EEF5FA] sm:text-3xl">
            Turunkan ritme napasmu sejenak
          </h1>
          <p className="max-w-2xl text-sm text-[#94A9BC]">
            Panduan napas visual dan suara ambient prosedural langsung di browser — tanpa mengunduh audio eksternal.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <Link
            href="/"
            className="rounded-lg border border-[rgba(148,197,224,0.16)] bg-[#0E1C29] px-3 py-2 text-[#94A9BC] transition hover:border-[#38BDF8]/40 hover:text-[#EEF5FA]"
          >
            ← Curhat
          </Link>
          <Link
            href="/radar"
            className="rounded-lg border border-[rgba(148,197,224,0.16)] bg-[#0E1C29] px-3 py-2 text-[#94A9BC] transition hover:border-[#2DD4BF]/40 hover:text-[#EEF5FA]"
          >
            Radar Burnout →
          </Link>
        </div>
      </div>

      {needsAudioUnlock && sound !== 'none' && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-4 py-3 text-sm text-[#EEF5FA]">
          <p className="text-[#EEF5FA]/90">
            Timer napas sudah berjalan. Browser menahan pemutaran suara otomatis — ketuk tombol di kanan untuk menyalakan suara ambient.
          </p>
          <button
            type="button"
            onClick={handleUnlockAudio}
            className="rounded-xl bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#07111A] transition hover:bg-[#7DD3FC]"
          >
            Aktifkan Suara
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Panel Lingkaran Napas Utama */}
        <section className="flex flex-col items-center justify-between rounded-3xl border border-[rgba(148,197,224,0.12)] bg-[#0E1C29]/90 p-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.35)] sm:p-8">
          <div className="flex w-full items-center justify-between text-xs text-[#94A9BC]">
            <span>
              Siklus {snapshot.cycleIndex} dari {snapshot.totalCycles}
            </span>
            <span className="tabular-nums">
              Sisa {formatClock(snapshot.remainingTotalSec)}
            </span>
          </div>

          <div className="relative my-8 flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72">
            {/* Ring progress keseluruhan */}
            <svg
              viewBox="0 0 240 240"
              className="absolute inset-0 h-full w-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="120"
                cy="120"
                r="108"
                fill="none"
                stroke="rgba(148, 197, 224, 0.1)"
                strokeWidth="4"
              />
              <circle
                cx="120"
                cy="120"
                r="108"
                fill="none"
                stroke="#2DD4BF"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
                className="transition-[stroke-dashoffset] duration-150 ease-linear"
              />
            </svg>

            {/* Pendaran atmosfer orb */}
            <div
              aria-hidden="true"
              style={{
                transform: `scale(${orbScale.toFixed(3)})`,
                opacity: snapshot.completed ? 0.45 : 0.45 + (orbScale - 0.58) * 0.85,
              }}
              className="absolute h-48 w-48 rounded-full bg-[radial-gradient(circle_at_35%_30%,rgba(56,189,248,0.65),rgba(45,212,191,0.38)_55%,rgba(7,17,26,0)_76%)] blur-xl transition-transform duration-150 ease-linear"
            />

            {/* Orb utama */}
            <div
              style={{ transform: `scale(${orbScale.toFixed(3)})` }}
              className="relative flex h-44 w-44 flex-col items-center justify-center rounded-full border border-[#2DD4BF]/40 bg-[radial-gradient(circle_at_30%_25%,rgba(56,189,248,0.28),rgba(14,28,41,0.92)_72%)] shadow-[0_0_45px_rgba(45,212,191,0.22)] transition-transform duration-150 ease-linear"
            >
              <span className="text-xs font-medium uppercase tracking-[0.16em] text-[#2DD4BF]">
                {snapshot.completed
                  ? 'Selesai'
                  : isRunning || elapsedSec > 0
                    ? snapshot.phase.label
                    : 'Siap'}
              </span>
              <span className="mt-1 text-4xl font-semibold tabular-nums text-[#EEF5FA]">
                {snapshot.completed
                  ? '✓'
                  : isRunning || elapsedSec > 0
                    ? snapshot.phaseRemainingSec
                    : formatClock(patternConfig.totalDurationSec)}
              </span>
            </div>
          </div>

          <div className="min-h-[3.25rem] space-y-1">
            <p className="text-base font-medium text-[#EEF5FA]">
              {snapshot.completed
                ? 'Satu putaran napas selesai — tubuhmu baru saja mendapat jeda.'
                : isRunning || elapsedSec > 0
                  ? snapshot.phase.hint
                  : patternConfig.description}
            </p>
            <p className="text-xs text-[#94A9BC]">
              {patternConfig.name} · {patternConfig.badgeLabel}
            </p>
          </div>

          {!snapshot.completed ? (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleToggleRun}
                className="rounded-xl bg-[#2DD4BF] px-6 py-2.5 text-sm font-semibold text-[#07111A] transition hover:bg-[#5EEAD4]"
              >
                {isRunning ? 'Jeda' : elapsedSec > 0 ? 'Lanjutkan' : 'Mulai Napas'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={elapsedSec === 0 && !isRunning}
                className="rounded-xl border border-[rgba(148,197,224,0.18)] bg-[#07111A]/60 px-4 py-2.5 text-sm text-[#94A9BC] transition hover:border-[#38BDF8]/40 hover:text-[#EEF5FA] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Ulang
              </button>
            </div>
          ) : (
            <div className="mt-6 w-full rounded-2xl border border-[#2DD4BF]/30 bg-[#07111A]/80 p-4 text-left">
              {savedOutcome === null ? (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-[#EEF5FA]">
                    Bagaimana rasanya setelah jeda ini?
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleCheckIn('lebih_lega')}
                      className="rounded-xl bg-[#2DD4BF] px-4 py-2 text-xs font-semibold text-[#07111A] transition hover:bg-[#5EEAD4]"
                    >
                      Lebih lega
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCheckIn('lumayan_tenang')}
                      className="rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-4 py-2 text-xs font-medium text-[#EEF5FA] transition hover:bg-[#38BDF8]/25"
                    >
                      Lumayan tenang
                    </button>
                    <button
                      type="button"
                      onClick={handleExtraCycle}
                      className="rounded-xl border border-[rgba(148,197,224,0.2)] px-4 py-2 text-xs text-[#94A9BC] transition hover:text-[#EEF5FA]"
                    >
                      Ulangi 1 putaran
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#2DD4BF]">
                      Tercatat sebagai{' '}
                      {savedOutcome === 'lebih_lega' ? '"Lebih lega"' : '"Lumayan tenang"'}
                    </p>
                    <p className="text-xs text-[#94A9BC]">
                      Kombinasi ini disimpan ke Resep Pemulihan Pribadimu.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="rounded-lg border border-[rgba(148,197,224,0.2)] px-3 py-1.5 text-xs text-[#94A9BC] hover:text-[#EEF5FA]"
                    >
                      Sesi Lagi
                    </button>
                    <Link
                      href="/radar"
                      className="rounded-lg bg-[#38BDF8]/20 px-3 py-1.5 text-xs font-medium text-[#38BDF8] hover:bg-[#38BDF8]/30"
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
          <div className="rounded-3xl border border-[rgba(148,197,224,0.12)] bg-[#0E1C29]/90 p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#EEF5FA]">Pola Napas</h2>
              {bestRecipe && (
                <span className="text-[11px] text-[#2DD4BF]">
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
                    className={`w-full rounded-2xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-[#2DD4BF]/60 bg-[#2DD4BF]/10'
                        : 'border-[rgba(148,197,224,0.12)] bg-[#07111A]/60 hover:border-[rgba(148,197,224,0.28)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#EEF5FA]">
                        {cfg.name}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isFavorite && (
                          <span className="rounded-full bg-[#2DD4BF]/20 px-2 py-0.5 text-[10px] font-semibold text-[#2DD4BF]">
                            Andalanmu
                          </span>
                        )}
                        <span className="text-[11px] text-[#94A9BC]">
                          {cfg.badgeLabel}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#94A9BC]">
                      {cfg.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl border border-[rgba(148,197,224,0.12)] bg-[#0E1C29]/90 p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#EEF5FA]">
                Suara Ambient Prosedural
              </h2>
              <span className="text-[11px] text-[#94A9BC]">Web Audio API</span>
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
                    className={`rounded-2xl border p-3 text-left transition ${
                      selected
                        ? 'border-[#38BDF8]/60 bg-[#38BDF8]/12'
                        : 'border-[rgba(148,197,224,0.12)] bg-[#07111A]/60 hover:border-[rgba(148,197,224,0.28)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-[#EEF5FA]">
                        {item.label}
                      </span>
                      {isFavorite && (
                        <span className="rounded-full bg-[#2DD4BF]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#2DD4BF]">
                          Andalanmu
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#94A9BC]">{item.subtitle}</p>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#94A9BC]">
                <label htmlFor="ambient-volume">Volume Suara Latar</label>
                <span className="tabular-nums">{Math.round(volume * 100)}%</span>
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
                className="w-full accent-[#2DD4BF] disabled:opacity-40"
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
