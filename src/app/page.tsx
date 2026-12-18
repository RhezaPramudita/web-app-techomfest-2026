'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AudioOrb from '@/components/AudioOrb';
import MentalLoadResult from '@/components/MentalLoadResult';
import {
  classifyPace,
  createMicMonitor,
  type MicMonitor,
} from '@/lib/audio-engine';
import { buildCrisisResult, detectCrisis } from '@/lib/crisis-guard';
import { analyzeLocally } from '@/lib/local-analyzer';
import {
  getBestRecoveryRecipe,
  loadStore,
  saveSession,
  type BestRecoveryRecipe,
} from '@/lib/storage';
import type { AnalysisResult, AudioMetrics, UnloadSession } from '@/lib/types';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export default function StudioCurhatPage() {
  const [inputMode, setInputMode] = useState<'voice' | 'text'>('voice');
  const [speechSupported, setSpeechSupported] = useState(true);
  const [micNotice, setMicNotice] = useState<string | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [activeSession, setActiveSession] = useState<UnloadSession | null>(null);
  const [bestRecipe, setBestRecipe] = useState<BestRecoveryRecipe | null>(null);

  const micMonitorRef = useRef<MicMonitor | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const isRecordingRef = useRef(false);

  useEffect(() => {
    const store = loadStore();
    setBestRecipe(getBestRecoveryRecipe(store));

    const ctor = getSpeechRecognitionCtor();
    if (!ctor) {
      setSpeechSupported(false);
      setInputMode('text');
      setMicNotice(
        'Pengenalan suara belum tersedia di browser ini (misalnya Firefox). Kamu tetap bisa bercerita dengan nyaman lewat ketikan di bawah.',
      );
    }

    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // abaikan
      }
      micMonitorRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (!isRecording) return undefined;
    const timer = window.setInterval(() => {
      setDurationSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  const combinedTranscript = useMemo(() => {
    return [transcript.trim(), interimTranscript.trim()]
      .filter(Boolean)
      .join(' ');
  }, [interimTranscript, transcript]);

  const liveWordCount = useMemo(
    () => countWords(combinedTranscript),
    [combinedTranscript],
  );

  const liveWpm = useMemo(() => {
    if (durationSec < 2 || liveWordCount === 0) return 0;
    return Math.round((liveWordCount / durationSec) * 60);
  }, [durationSec, liveWordCount]);

  const livePaceLabel = useMemo(() => classifyPace(liveWpm), [liveWpm]);

  const getMicEnergy = useCallback(() => {
    return micMonitorRef.current?.getCurrentEnergy() ?? 0;
  }, []);

  const stopRecordingHandles = useCallback((wordsForMetrics: number): AudioMetrics | undefined => {
    isRecordingRef.current = false;
    setIsRecording(false);
    try {
      recognitionRef.current?.stop();
    } catch {
      // abaikan
    }
    recognitionRef.current = null;

    if (micMonitorRef.current) {
      const metrics = micMonitorRef.current.stop(wordsForMetrics);
      micMonitorRef.current = null;
      return metrics;
    }
    return undefined;
  }, []);

  const runAnalysis = useCallback(
    async (
      rawText: string,
      mode: 'voice' | 'text',
      audioMetrics?: AudioMetrics,
    ) => {
      const cleaned = rawText.trim();
      if (cleaned.length < 10 && !detectCrisis(cleaned)) {
        setErrorMessage(
          'Ceritakan sedikit lebih panjang (minimal 10 karakter) agar Reda bisa memetakan bebanmu.',
        );
        return;
      }

      setErrorMessage(null);
      setIsAnalyzing(true);

      let analysis: AnalysisResult;
      if (detectCrisis(cleaned)) {
        analysis = buildCrisisResult(audioMetrics);
      } else {
        try {
          const res = await fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              transcript: cleaned,
              ...(audioMetrics ? { audioMetrics } : {}),
            }),
          });
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          analysis = (await res.json()) as AnalysisResult;
        } catch {
          analysis = analyzeLocally(cleaned, audioMetrics);
        }
      }

      const newSession: UnloadSession = {
        id: `sesi-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
        inputMode: mode,
        transcript: cleaned,
        ...(audioMetrics ? { audioMetrics } : {}),
        analysis,
        breathingCompleted: false,
      };

      const nextStore = saveSession(newSession);
      setBestRecipe(
        getBestRecoveryRecipe(nextStore, analysis.triggers[0]),
      );
      setActiveSession(newSession);
      setIsAnalyzing(false);
    },
    [],
  );

  const handleStartRecording = async () => {
    setErrorMessage(null);
    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor) {
      setSpeechSupported(false);
      setInputMode('text');
      setMicNotice(
        'Pengenalan suara belum tersedia di browser ini. Kamu tetap bisa bercerita lewat ketikan di bawah.',
      );
      return;
    }

    try {
      const monitor = createMicMonitor();
      await monitor.start();
      micMonitorRef.current = monitor;

      const recognition = new SpeechCtor();
      recognition.lang = 'id-ID';
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i][0]?.transcript ?? '';
          if (event.results[i].isFinal) {
            finalChunk += `${piece} `;
          } else {
            interimChunk += piece;
          }
        }
        if (finalChunk.trim()) {
          setTranscript((prev) => [prev.trim(), finalChunk.trim()].filter(Boolean).join(' '));
        }
        setInterimTranscript(interimChunk.trim());
      };

      recognition.onerror = (ev) => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          stopRecordingHandles(0);
          setInputMode('text');
          setMicNotice(
            'Izin mikrofon belum aktif. Kamu tetap bisa menuliskan isi kepalamu dengan tenang di bawah.',
          );
        } else if (
          ev.error === 'network' ||
          ev.error === 'audio-capture' ||
          ev.error === 'language-not-supported'
        ) {
          stopRecordingHandles(0);
          setInputMode('text');
          setMicNotice(
            'Transkrip suara otomatis sedang tidak tersedia di browser atau jaringan ini. Kamu tetap bisa menuliskan isi kepalamu di bawah.',
          );
        }
      };

      recognition.onend = () => {
        if (isRecordingRef.current) {
          try {
            recognition.start();
          } catch {
            // abaikan restart cepat
          }
        }
      };

      recognitionRef.current = recognition;
      setDurationSec(0);
      setTranscript('');
      setInterimTranscript('');
      isRecordingRef.current = true;
      setIsRecording(true);
      recognition.start();
    } catch {
      micMonitorRef.current?.dispose();
      micMonitorRef.current = null;
      setInputMode('text');
      setMicNotice(
        'Mikrofon belum dapat diakses atau izin ditolak. Kamu tetap bisa bercerita lewat ketikan di bawah.',
      );
    }
  };

  const handleResetRecording = () => {
    stopRecordingHandles(0);
    setDurationSec(0);
    setTranscript('');
    setInterimTranscript('');
    setErrorMessage(null);
  };

  const handleFinishVoice = async () => {
    const finalText = combinedTranscript.trim();
    if (finalText.length < 10 && !detectCrisis(finalText)) {
      setErrorMessage(
        'Belum cukup teks untuk diurai (minimal 10 karakter). Lanjutkan berbicara atau ketik singkat di kotak transkrip.',
      );
      return;
    }
    const metrics = stopRecordingHandles(countWords(finalText));
    setTranscript(finalText);
    setInterimTranscript('');
    await runAnalysis(finalText, 'voice', metrics);
  };

  const handleNewSession = () => {
    setActiveSession(null);
    setTranscript('');
    setInterimTranscript('');
    setDurationSec(0);
    setErrorMessage(null);
  };

  if (activeSession) {
    return (
      <main>
        <MentalLoadResult
          session={activeSession}
          bestRecipe={bestRecipe}
          onNewSession={handleNewSession}
          onSessionChange={setActiveSession}
        />
      </main>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* VIEW 2: ACTIVE RECORDING STUDIO                                        */
  /* ---------------------------------------------------------------------- */
  if (isRecording) {
    return (
      <main className="mx-auto w-full max-w-[1380px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        <div className="grid items-center gap-7 lg:grid-cols-[0.88fr_1.35fr]">
          {/* Left: Embossed Link Water Listening Vessel */}
          <section className="glass-card-link flex flex-col items-center gap-5 rounded-[30px] px-6 py-8 text-center sm:p-10">
            <AudioOrb mode="listening" getEnergy={getMicEnergy} size={250} priority />

            <div className="inline-flex items-center gap-2 rounded-full border border-[#F8D0BA] bg-[#FFF2EA] px-4 py-2 text-sm font-semibold text-[#B44318] shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)]">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full bg-[#E06D44]"
              />
              <span className="tabular-nums">
                Merekam · {formatClock(durationSec)} / 01:30
              </span>
            </div>

            {durationSec >= 90 && (
              <p className="text-xs font-medium text-[#1B6391]">
                Sudah melewati 90 detik. Kamu bisa berhenti kapan saja agar ringkasan tetap fokus.
              </p>
            )}

            <div className="chip-raised rounded-full px-4 py-2 text-xs font-medium text-[#47627A] tabular-nums">
              Tempo bicara:{' '}
              <span className="font-semibold capitalize text-[#0A2239]">
                {livePaceLabel}
              </span>
              {liveWpm > 0 ? ` (${liveWpm} kpm)` : ' (menunggu suara)'}
            </div>
          </section>

          {/* Right: Live Editable Transcript & Actions */}
          <section className="space-y-5">
            <div className="space-y-2">
              <h1 className="font-display text-3xl font-bold tracking-tight text-[#0A2239] sm:text-[42px] sm:leading-[1.12]">
                <span className="text-[#1B6391]">Olo</span> sedang mendengarkanmu.
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#47627A] sm:text-[15px]">
                Bicara senatural mungkin. Tidak perlu rapi atau terstruktur, kamu bisa merapikan transkrip ringan sebelum diurai.
              </p>
            </div>

            <div className="glass-card space-y-3 rounded-[24px] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="live-transcript-edit"
                  className="text-xs font-semibold text-[#47627A]"
                >
                  Pratinjau transkrip (bisa diedit ringan)
                </label>
                <span className="rounded-full bg-[#E2F5F3] px-3 py-1 text-xs font-semibold text-[#146C65]">
                  id-ID · Lokal
                </span>
              </div>

              <textarea
                id="live-transcript-edit"
                rows={4}
                maxLength={3000}
                value={combinedTranscript}
                onChange={(e) => {
                  setTranscript(e.target.value);
                  setInterimTranscript('');
                }}
                placeholder="Suaramu akan muncul di sini saat kamu mulai berbicara..."
                className="w-full resize-y rounded-2xl border border-[#CFE0EE] bg-[#F4F8FB] px-4 py-3 text-sm leading-relaxed text-[#0A2239] placeholder:text-[#47627A]/70"
              />
            </div>

            {errorMessage && (
              <p
                role="alert"
                className="rounded-2xl border border-[#F8D0BA] bg-[#FFF2EA] px-4 py-3 text-xs font-medium text-[#B44318]"
              >
                {errorMessage}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleResetRecording}
                disabled={isAnalyzing}
                className="chip-raised inline-flex min-h-[48px] items-center justify-center rounded-full px-6 py-3 text-sm font-bold text-[#0A2239]"
              >
                Ulangi Rekaman
              </button>
              <button
                type="button"
                onClick={handleFinishVoice}
                disabled={isAnalyzing}
                className="btn-embossed-navy inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-full px-7 py-3 text-sm font-bold text-white"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect x="6" y="6" width="12" height="12" rx="2.5" fill="#9FD8F0" />
                </svg>
                {isAnalyzing ? 'Merapikan Beban...' : 'Selesai & Urai Beban'}
              </button>
            </div>
          </section>
        </div>
      </main>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* VIEW 1 & VIEW 3: STUDIO CURHAT (SUARA IDLE | KETIK)                    */
  /* ---------------------------------------------------------------------- */
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-10.5rem)] w-full max-w-3xl flex-col justify-center px-4 py-8 sm:px-6 lg:py-12">
      <section className="flex flex-col items-center space-y-6">
          {inputMode === 'voice' ? (
            <div className="space-y-3 text-center">
              <h1 className="font-display max-w-2xl text-balance text-3xl font-bold tracking-tight text-[#0A2239] sm:text-[44px] sm:leading-[1.12]">
                Keluarkan dulu apa yang{' '}
                <span className="text-[#1B6391]">memenuhi kepalamu.</span>
              </h1>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="chip-raised flex h-16 w-16 shrink-0 items-center justify-center rounded-full">
                <img
                  src="/mascots/bubu.svg"
                  alt="Bubu si Gurita menemani sesi menulis"
                  width={56}
                  height={56}
                  className="animate-bob"
                />
              </div>
              <div className="space-y-1.5">
                <h1 className="font-display text-balance text-3xl font-bold tracking-tight text-[#0A2239] sm:text-4xl">
                  Tuliskan saja yang sedang{' '}
                  <span className="text-[#1B6391]">memberatkan.</span>
                </h1>
                <p className="mx-auto max-w-xl text-sm leading-relaxed text-[#47627A]">
                  Bubu membantu memilah mana yang bisa kamu kendalikan hari ini dan mana yang boleh dilepaskan dulu.
                </p>
              </div>
            </div>
          )}

          {/* Mode Toggle: Suara | Ketik */}
          <div
            role="tablist"
            aria-label="Pilih metode curhat"
            className="chip-raised inline-flex items-center gap-1 rounded-full p-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'voice'}
              onClick={() => {
                setInputMode('voice');
                setErrorMessage(null);
              }}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition ${
                inputMode === 'voice'
                  ? 'btn-embossed-navy text-white'
                  : 'text-[#47627A] hover:text-[#0A2239]'
              }`}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="9"
                  y="3"
                  width="6"
                  height="11"
                  rx="3"
                  stroke={inputMode === 'voice' ? '#9FD8F0' : '#47627A'}
                  strokeWidth="2"
                />
                <path
                  d="M5 11a7 7 0 0 0 14 0M12 18v3"
                  stroke={inputMode === 'voice' ? '#9FD8F0' : '#47627A'}
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              Suara
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'text'}
              onClick={() => {
                setInputMode('text');
                setErrorMessage(null);
              }}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition ${
                inputMode === 'text'
                  ? 'btn-embossed-navy text-white'
                  : 'text-[#47627A] hover:text-[#0A2239]'
              }`}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="3"
                  y="5"
                  width="18"
                  height="14"
                  rx="2.5"
                  stroke={inputMode === 'text' ? '#9FD8F0' : '#47627A'}
                  strokeWidth="2"
                />
                <path
                  d="M7 9h2M11 9h2M15 9h2M7 13h10"
                  stroke={inputMode === 'text' ? '#9FD8F0' : '#47627A'}
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              Ketik
            </button>
          </div>

          {micNotice && (
            <div
              role="status"
              className="flex w-full items-start gap-3 rounded-2xl border border-[#F8D0BA] bg-[#FFF2EA] px-4 py-3 text-xs leading-relaxed text-[#1B6391]"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              >
                <circle cx="12" cy="12" r="9" stroke="#1B6391" strokeWidth="2" />
                <path
                  d="M12 8v5M12 16.5v.5"
                  stroke="#1B6391"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              <span>{micNotice}</span>
            </div>
          )}

          {inputMode === 'voice' ? (
            /* Embossed Ceramic-Glass Voice Stage Card */
            <div className="glass-card flex w-full flex-col items-center gap-7 rounded-[28px] p-6 text-center sm:flex-row sm:px-9 sm:py-9 sm:text-left">
              <AudioOrb mode="idle" size={236} priority />

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <h2 className="font-display text-2xl font-bold tracking-tight text-[#0A2239]">
                    {isAnalyzing
                      ? 'Olo sedang merapikan isi kepalamu...'
                      : 'Olo siap mendengarkan.'}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#47627A]">
                    Ceritakan ke Olo lewat suara atau ketikan. Reda merapikannya menjadi peta beban dan maksimal 2 langkah kecil tanpa menyimpan curhatan di server.
                  </p>
                </div>

                {errorMessage && (
                  <p
                    role="alert"
                    className="rounded-xl border border-[#F8D0BA] bg-[#FFF2EA] px-3.5 py-2 text-xs font-medium text-[#B44318]"
                  >
                    {errorMessage}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={handleStartRecording}
                    className="btn-embossed-navy inline-flex min-h-[48px] items-center gap-2.5 rounded-full px-7 py-3 text-sm font-bold text-white"
                  >
                    <svg
                      width="17"
                      height="17"
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                    >
                      <rect
                        x="9"
                        y="3"
                        width="6"
                        height="11"
                        rx="3"
                        stroke="#9FD8F0"
                        strokeWidth="2"
                      />
                      <path
                        d="M5 11a7 7 0 0 0 14 0M12 18v3"
                        stroke="#9FD8F0"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                    {isAnalyzing ? 'Menganalisis...' : 'Mulai Bicara dengan Olo'}
                  </button>

                  {!speechSupported && (
                    <button
                      type="button"
                      onClick={() => setInputMode('text')}
                      className="chip-raised inline-flex min-h-[44px] items-center rounded-full px-4 py-2 text-xs font-semibold text-[#0A2239]"
                    >
                      Beralih ke Ketik
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Embossed Ceramic-Glass Type Form */
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runAnalysis(transcript, 'text');
              }}
              className="glass-card w-full space-y-3.5 rounded-[24px] p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="curhat-text-input"
                  className="text-sm font-semibold text-[#0A2239]"
                >
                  Apa yang sedang kamu pikirkan?
                </label>
                <span className="text-xs font-medium text-[#47627A] tabular-nums">
                  {transcript.length} / 3.000 karakter
                </span>
              </div>

              <textarea
                id="curhat-text-input"
                rows={5}
                maxLength={3000}
                value={transcript}
                onChange={(e) => {
                  setTranscript(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="Tulis apa saja yang terasa menumpuk hari ini (minimal 10 karakter)..."
                className="w-full resize-y rounded-2xl border border-[#CFE0EE] bg-[#F4F8FB] px-4 py-3.5 text-sm leading-relaxed text-[#0A2239] placeholder:text-[#47627A]/70"
              />

              {errorMessage && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#F8D0BA] bg-[#FFF2EA] px-3.5 py-2 text-xs font-medium text-[#B44318]"
                >
                  {errorMessage}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-[#47627A]">
                  Otomatis beralih ke analisis lokal bila perangkat sedang offline.
                </p>
                <button
                  type="submit"
                  disabled={isAnalyzing}
                  className="btn-embossed-navy inline-flex min-h-[46px] items-center justify-center rounded-full px-6 py-2.5 text-sm font-bold text-white"
                >
                  {isAnalyzing ? 'Menganalisis...' : 'Urai Beban Pikiran'}
                </button>
              </div>
            </form>
          )}
        </section>
    </main>
  );
}
