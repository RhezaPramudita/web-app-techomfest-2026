'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import BurnoutCharts from '@/components/BurnoutCharts';
import {
  clearAllData,
  clearDemoData,
  computeWeeklySummary,
  deleteSession,
  exportStoreJson,
  getBestRecoveryRecipe,
  loadStore,
  reloadDemoData,
  toggleMicroStep,
} from '@/lib/storage';
import type { RedaStore, UnloadSession } from '@/lib/types';

function formatSessionDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function tierBadgeStyle(tier: UnloadSession['analysis']['loadTier']): string {
  if (tier === 'tinggi') {
    return 'border-[#FB7185]/40 bg-[#FB7185]/15 text-[#FB7185]';
  }
  if (tier === 'sedang') {
    return 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]';
  }
  return 'border-[#2DD4BF]/40 bg-[#2DD4BF]/15 text-[#2DD4BF]';
}

function soundLabel(sound: string): string {
  if (sound === 'rain') return 'Hujan Lembut';
  if (sound === 'ocean') return 'Laut Dalam';
  if (sound === 'brown') return 'Brown Noise';
  return 'Hening';
}

export default function RadarPage() {
  const [store, setStore] = useState<RedaStore | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  useEffect(() => {
    const initial = loadStore();
    setStore(initial);
    if (initial.sessions.length > 0) {
      setExpandedId(initial.sessions[0].id);
    }
  }, []);

  const summary = useMemo(() => {
    if (!store) return null;
    return computeWeeklySummary(store);
  }, [store]);

  const bestRecipe = useMemo(() => {
    if (!store || !summary) return null;
    return getBestRecoveryRecipe(store, summary.topTrigger);
  }, [store, summary]);

  const hasDemoSessions = Boolean(store?.sessions.some((s) => s.isDemo));

  const handleClearDemo = () => {
    const next = clearDemoData();
    setStore(next);
    setExpandedId(next.sessions[0]?.id ?? null);
  };

  const handleReloadDemo = () => {
    const next = reloadDemoData();
    setStore(next);
    setExpandedId(next.sessions[0]?.id ?? null);
    setConfirmClearAll(false);
  };

  const handleConfirmClearAll = () => {
    const next = clearAllData();
    setStore(next);
    setExpandedId(null);
    setConfirmClearAll(false);
  };

  const handleToggleStep = (sessionId: string, stepId: string) => {
    const next = toggleMicroStep(sessionId, stepId);
    setStore(next);
  };

  const handleDeleteSession = (sessionId: string) => {
    const next = deleteSession(sessionId);
    setStore(next);
    if (expandedId === sessionId) {
      setExpandedId(next.sessions[0]?.id ?? null);
    }
  };

  const handleCopySummary = async () => {
    if (!summary || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(summary.copyText);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      setCopiedSummary(false);
    }
  };

  const handleExportJson = () => {
    if (!store) return;
    const json = exportStoreJson(store);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateTag = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `reda-data-${dateTag}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!store || !summary) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-[rgba(148,197,224,0.12)] bg-[#0E1C29]/80 p-8 text-center text-sm text-[#94A9BC]">
          Memuat Radar Burnout...
        </div>
      </main>
    );
  }

  const trendLabel =
    summary.trend === 'membaik'
      ? 'Membaik ↓'
      : summary.trend === 'meningkat'
        ? 'Meningkat ↑'
        : 'Stabil →';
  const trendColor =
    summary.trend === 'membaik'
      ? 'text-[#2DD4BF]'
      : summary.trend === 'meningkat'
        ? 'text-[#FB7185]'
        : 'text-[#38BDF8]';

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#38BDF8]">
            Radar Burnout · Analitis &amp; Pencegahan
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#EEF5FA] sm:text-3xl">
            Pola beban pikiran &amp; pemulihanmu
          </h1>
          <p className="text-sm text-[#94A9BC]">
            Semua riwayat tersimpan lokal di browser perangkatmu — hanya kamu yang memegangnya.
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
            href="/tenang"
            className="rounded-lg border border-[rgba(148,197,224,0.16)] bg-[#0E1C29] px-3 py-2 text-[#94A9BC] transition hover:border-[#2DD4BF]/40 hover:text-[#EEF5FA]"
          >
            Ruang Reda →
          </Link>
        </div>
      </div>

      {hasDemoSessions && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-4 py-3 text-sm">
          <p className="text-[#EEF5FA]">
            Menampilkan data contoh 7 hari agar pola langsung terlihat.
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={handleClearDemo}
              className="rounded-lg border border-[rgba(148,197,224,0.28)] bg-[#07111A]/60 px-3 py-1.5 font-medium text-[#EEF5FA] transition hover:border-[#FB7185]/50 hover:text-[#FB7185]"
            >
              Hapus Data Contoh
            </button>
            <Link
              href="/"
              className="rounded-lg bg-[#2DD4BF] px-3 py-1.5 font-semibold text-[#07111A] transition hover:bg-[#5EEAD4]"
            >
              Mulai Sesi Sendiri
            </Link>
          </div>
        </div>
      )}

      {/* 4 Kartu Ringkasan */}
      <section
        aria-label="Metrik utama 7 hari"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-[rgba(148,197,224,0.12)] bg-[#0E1C29]/90 p-4">
          <p className="text-xs text-[#94A9BC]">Rata-Rata Beban (7 Hari)</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tabular-nums text-[#EEF5FA]">
              {summary.avgScore}
              <span className="text-sm font-normal text-[#94A9BC]">/100</span>
            </span>
            <span className={`text-xs font-medium ${trendColor}`}>{trendLabel}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[rgba(148,197,224,0.12)] bg-[#0E1C29]/90 p-4">
          <p className="text-xs text-[#94A9BC]">Waktu Paling Rawan</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-[#EEF5FA]">
              {store.sessions.length > 0 ? summary.peakWindow : '-'}
            </span>
            <span className="text-xs text-[#94A9BC]">Jam puncak stres</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[rgba(148,197,224,0.12)] bg-[#0E1C29]/90 p-4">
          <p className="text-xs text-[#94A9BC]">Pemicu Paling Sering</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="truncate text-xl font-semibold text-[#EEF5FA]">
              {summary.topTriggerCount > 0 ? summary.topTrigger : '-'}
            </span>
            <span className="shrink-0 text-xs tabular-nums text-[#94A9BC]">
              {summary.topTriggerCount}x muncul
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[rgba(148,197,224,0.12)] bg-[#0E1C29]/90 p-4">
          <p className="text-xs text-[#94A9BC]">Pemulihan Selesai</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tabular-nums text-[#2DD4BF]">
              {summary.completedSteps}
              <span className="ml-1 text-xs font-normal text-[#94A9BC]">langkah</span>
            </span>
            <span className="text-xs tabular-nums text-[#94A9BC]">
              {summary.breathingCount} napas
            </span>
          </div>
        </div>
      </section>

      {/* Grafik Kurva & Distribusi Pemicu */}
      <BurnoutCharts sessions={store.sessions} />

      {/* Ringkasan 3 Baris & Resep Pemulihan Pribadi */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col justify-between rounded-3xl border border-[rgba(148,197,224,0.12)] bg-[#0E1C29]/90 p-5 sm:p-6">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#EEF5FA]">
                Ringkasan Mingguan 3 Baris
              </h2>
              <button
                type="button"
                onClick={handleCopySummary}
                className="rounded-lg border border-[rgba(148,197,224,0.2)] bg-[#07111A]/60 px-3 py-1.5 text-xs font-medium text-[#EEF5FA] transition hover:border-[#2DD4BF]/50"
              >
                {copiedSummary ? 'Tersalin ✓' : 'Salin Ringkasan'}
              </button>
            </div>
            <ul className="space-y-2.5 text-sm leading-relaxed text-[#EEF5FA]/90">
              {summary.lines.map((line, index) => (
                <li
                  key={index}
                  className="flex gap-2.5 rounded-xl border border-[rgba(148,197,224,0.08)] bg-[#07111A]/60 p-3"
                >
                  <span className="mt-0.5 text-xs font-semibold text-[#2DD4BF]">
                    0{index + 1}
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-3xl border border-[rgba(148,197,224,0.12)] bg-[#0E1C29]/90 p-5 sm:p-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#2DD4BF]">
              Resep Pemulihan Pribadi
            </p>
            <h2 className="mt-1 text-base font-semibold text-[#EEF5FA]">
              Kombinasi yang paling membantumu lega
            </h2>

            {bestRecipe ? (
              <div className="mt-4 space-y-3 rounded-2xl border border-[#2DD4BF]/30 bg-[#07111A]/75 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#EEF5FA]">
                    {bestRecipe.pattern === 'box'
                      ? 'Box Breathing (4-4-4-4)'
                      : 'Relaksasi 4-7-8'}{' '}
                    + {soundLabel(bestRecipe.sound)}
                  </span>
                  <span className="rounded-full bg-[#2DD4BF]/15 px-2.5 py-0.5 text-xs font-medium text-[#2DD4BF]">
                    {bestRecipe.count}x efektif
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#94A9BC]">
                  {bestRecipe.matchedTrigger
                    ? `Paling sering memberi rasa lega saat pemicu ${bestRecipe.matchedTrigger} muncul.`
                    : 'Berdasarkan riwayat check-in Ruang Reda yang paling sering membuatmu lebih lega.'}
                </p>
                <Link
                  href={`/tenang?autostart=1&pattern=${bestRecipe.pattern}&sound=${bestRecipe.sound}`}
                  className="inline-flex items-center rounded-xl bg-[#2DD4BF] px-4 py-2 text-xs font-semibold text-[#07111A] transition hover:bg-[#5EEAD4]"
                >
                  Coba Sekarang →
                </Link>
              </div>
            ) : (
              <div className="mt-4 space-y-3 rounded-2xl border border-dashed border-[rgba(148,197,224,0.18)] bg-[#07111A]/50 p-4 text-xs text-[#94A9BC]">
                <p>
                  Belum ada catatan check-in Ruang Reda. Selesaikan 1 putaran napas untuk menemukan kombinasi favoritmu.
                </p>
                <Link
                  href="/tenang"
                  className="inline-flex items-center rounded-xl border border-[#2DD4BF]/40 px-3.5 py-2 font-medium text-[#2DD4BF] hover:bg-[#2DD4BF]/10"
                >
                  Buka Ruang Reda →
                </Link>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Riwayat Sesi */}
      <section className="rounded-3xl border border-[rgba(148,197,224,0.12)] bg-[#0E1C29]/90 p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#EEF5FA]">Riwayat Sesi</h2>
            <p className="text-xs text-[#94A9BC]">
              Klik kartu untuk melihat Peta Beban Pikiran dan mencentang ulang langkah mikro.
            </p>
          </div>
          <span className="text-xs tabular-nums text-[#94A9BC]">
            {store.sessions.length} sesi
          </span>
        </div>

        {store.sessions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[rgba(148,197,224,0.16)] bg-[#07111A]/40 p-6 text-center text-sm text-[#94A9BC]">
            Riwayat sesi masih kosong.{' '}
            <Link href="/" className="font-medium text-[#2DD4BF] underline">
              Mulai curhat pertama
            </Link>
            .
          </div>
        ) : (
          <div className="space-y-3">
            {store.sessions.map((session) => {
              const isOpen = expandedId === session.id;
              return (
                <article
                  key={session.id}
                  className="rounded-2xl border border-[rgba(148,197,224,0.12)] bg-[#07111A]/75 transition"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : session.id)}
                    aria-expanded={isOpen}
                    className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A9BC]">
                        <span>{formatSessionDate(session.createdAt)}</span>
                        <span>·</span>
                        <span className="uppercase">{session.inputMode}</span>
                        {session.isDemo && (
                          <span className="rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 text-[10px] text-[#38BDF8]">
                            Contoh
                          </span>
                        )}
                        {session.breathingCompleted && (
                          <span className="rounded-full border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 px-2 py-0.5 text-[10px] text-[#2DD4BF]">
                            {session.recoveryNote === 'lebih_lega'
                              ? 'Lebih lega'
                              : session.recoveryNote === 'lumayan_tenang'
                                ? 'Lumayan tenang'
                                : 'Sudah napas'}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-[#EEF5FA]">
                        {session.analysis.emotionLabel}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {session.analysis.triggers.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-[#0E1C29] px-2 py-0.5 text-[11px] text-[#94A9BC]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-semibold tabular-nums ${tierBadgeStyle(
                          session.analysis.loadTier,
                        )}`}
                      >
                        {session.analysis.loadScore}/100
                      </span>
                      <span className="text-xs text-[#94A9BC]">{isOpen ? '▲' : '▼'}</span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="space-y-4 border-t border-[rgba(148,197,224,0.1)] px-4 py-4 text-xs">
                      <p className="leading-relaxed text-[#EEF5FA]/90">
                        “{session.transcript}”
                      </p>

                      {session.analysis.vocalNote && (
                        <p className="rounded-xl border border-[rgba(148,197,224,0.1)] bg-[#0E1C29]/70 px-3 py-2 text-[#94A9BC]">
                          {session.analysis.vocalNote}
                        </p>
                      )}

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-[rgba(148,197,224,0.1)] bg-[#0E1C29]/60 p-3">
                          <p className="mb-1.5 font-semibold text-[#2DD4BF]">
                            Di Dalam Kendalimu
                          </p>
                          <ul className="space-y-1 text-[#EEF5FA]/85">
                            {session.analysis.inControl.map((item, idx) => (
                              <li key={idx}>• {item}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded-xl border border-[rgba(148,197,224,0.1)] bg-[#0E1C29]/60 p-3">
                          <p className="mb-1.5 font-semibold text-[#94A9BC]">
                            Lepaskan Dulu
                          </p>
                          <ul className="space-y-1 text-[#94A9BC]">
                            {session.analysis.letGo.map((item, idx) => {
                              const released = session.releasedLetGo?.includes(idx);
                              return (
                                <li
                                  key={idx}
                                  className={released ? 'line-through opacity-60' : undefined}
                                >
                                  • {item}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      </div>

                      {session.analysis.microSteps.length > 0 && (
                        <div className="space-y-2">
                          <p className="font-semibold text-[#EEF5FA]">Langkah Mikro</p>
                          <div className="space-y-1.5">
                            {session.analysis.microSteps.map((step) => (
                              <label
                                key={step.id}
                                className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[rgba(148,197,224,0.1)] bg-[#0E1C29]/70 p-2.5"
                              >
                                <input
                                  type="checkbox"
                                  checked={step.done}
                                  onChange={() => handleToggleStep(session.id, step.id)}
                                  className="mt-0.5 accent-[#2DD4BF]"
                                />
                                <span
                                  className={`flex-1 ${
                                    step.done
                                      ? 'text-[#94A9BC] line-through'
                                      : 'text-[#EEF5FA]'
                                  }`}
                                >
                                  {step.text}{' '}
                                  <span className="text-[#94A9BC]">
                                    ({step.durationLabel})
                                  </span>
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <p className="italic text-[#94A9BC]">
                          {session.analysis.reframe}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleDeleteSession(session.id)}
                          className="rounded-lg border border-[#FB7185]/30 px-2.5 py-1 text-[11px] text-[#FB7185] transition hover:bg-[#FB7185]/15"
                        >
                          Hapus Sesi
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Kartu Privasi & Kontrol Data */}
      <section className="rounded-3xl border border-[rgba(148,197,224,0.12)] bg-[#0E1C29]/90 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#EEF5FA]">
              Privasi &amp; Kontrol Data Local-First
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-[#94A9BC]">
              Rekaman audio tidak pernah diunggah ke server. Seluruh riwayat sesi dan resep pemulihanmu tersimpan hanya di{' '}
              <code className="text-[#EEF5FA]">localStorage</code> browser ini.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleExportJson}
              className="rounded-xl border border-[rgba(148,197,224,0.2)] bg-[#07111A]/70 px-3.5 py-2 font-medium text-[#EEF5FA] transition hover:border-[#38BDF8]/50"
            >
              Ekspor JSON
            </button>
            <button
              type="button"
              onClick={handleReloadDemo}
              className="rounded-xl border border-[rgba(148,197,224,0.2)] bg-[#07111A]/70 px-3.5 py-2 font-medium text-[#94A9BC] transition hover:text-[#EEF5FA]"
            >
              Muat Data Contoh
            </button>

            {!confirmClearAll ? (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="rounded-xl border border-[#FB7185]/35 bg-[#FB7185]/10 px-3.5 py-2 font-medium text-[#FB7185] transition hover:bg-[#FB7185]/20"
              >
                Hapus Semua Data
              </button>
            ) : (
              <div className="flex items-center gap-1.5 rounded-xl border border-[#FB7185]/50 bg-[#FB7185]/15 px-2.5 py-1.5">
                <span className="text-[#EEF5FA]">Yakin hapus?</span>
                <button
                  type="button"
                  onClick={handleConfirmClearAll}
                  className="rounded-lg bg-[#FB7185] px-2.5 py-1 font-semibold text-[#07111A]"
                >
                  Ya, Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="rounded-lg px-2 py-1 text-[#94A9BC] hover:text-[#EEF5FA]"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
