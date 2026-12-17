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
    return 'border-[#F2B89B] bg-[#FFF2EA] text-[#B44318]';
  }
  if (tier === 'sedang') {
    return 'border-[#E9C98A] bg-[#FEF6E4] text-[#8F4F06]';
  }
  return 'border-[#B6E5DF] bg-[#E2F5F3] text-[#146C65]';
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
      <main className="mx-auto w-full max-w-[1380px] px-4 py-10 sm:px-6 lg:px-10">
        <div className="glass-card rounded-[28px] p-8 text-center text-sm text-[#47627A]">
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
      ? 'text-[#146C65]'
      : summary.trend === 'meningkat'
        ? 'text-[#B44318]'
        : 'text-[#1B6391]';

  return (
    <main className="mx-auto w-full max-w-[1380px] space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1B6391]">
            Radar Burnout · Analitis &amp; Pencegahan
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0A2239] sm:text-4xl">
            Pola beban pikiran &amp; pemulihanmu
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[#47627A]">
            Semua riwayat tersimpan lokal di browser perangkatmu, jadi hanya kamu yang memegangnya.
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
            href="/tenang"
            className="chip-raised inline-flex min-h-[44px] items-center rounded-full px-4 py-2 font-medium text-[#0A2239]"
          >
            Ruang Reda →
          </Link>
        </div>
      </div>

      {hasDemoSessions && (
        <div className="glass-card-link flex flex-wrap items-center justify-between gap-3 rounded-3xl px-5 py-4 text-sm">
          <p className="font-medium text-[#0A2239]">
            Menampilkan data contoh 7 hari agar pola burnout langsung terlihat.
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={handleClearDemo}
              className="chip-raised inline-flex min-h-[44px] items-center rounded-full px-4 py-2 font-medium text-[#0A2239] hover:text-[#B44318]"
            >
              Hapus Data Contoh
            </button>
            <Link
              href="/"
              className="btn-embossed-navy inline-flex min-h-[44px] items-center rounded-full px-4 py-2 font-semibold text-white"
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
        <div className="glass-card rounded-[24px] p-5">
          <p className="text-xs font-medium text-[#47627A]">Rata-Rata Beban (7 Hari)</p>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-extrabold tabular-nums text-[#0A2239]">
              {summary.avgScore}
              <span className="text-sm font-medium text-[#47627A]">/100</span>
            </span>
            <span className={`text-xs font-semibold ${trendColor}`}>{trendLabel}</span>
          </div>
        </div>

        <div className="glass-card rounded-[24px] p-5">
          <p className="text-xs font-medium text-[#47627A]">Waktu Paling Rawan</p>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-extrabold text-[#0A2239]">
              {store.sessions.length > 0 ? summary.peakWindow : '-'}
            </span>
            <span className="text-xs text-[#47627A]">Jam puncak stres</span>
          </div>
        </div>

        <div className="glass-card rounded-[24px] p-5">
          <p className="text-xs font-medium text-[#47627A]">Pemicu Paling Sering</p>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <span className="font-display truncate text-2xl font-extrabold text-[#0A2239]">
              {summary.topTriggerCount > 0 ? summary.topTrigger : '-'}
            </span>
            <span className="shrink-0 text-xs font-medium tabular-nums text-[#47627A]">
              {summary.topTriggerCount}x muncul
            </span>
          </div>
        </div>

        <div className="glass-card-seafoam rounded-[24px] p-5">
          <p className="text-xs font-medium text-[#146C65]">Pemulihan Selesai</p>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-extrabold tabular-nums text-[#146C65]">
              {summary.completedSteps}
              <span className="ml-1 text-xs font-semibold text-[#146C65]/80">langkah</span>
            </span>
            <span className="text-xs font-semibold tabular-nums text-[#146C65]">
              {summary.breathingCount} napas
            </span>
          </div>
        </div>
      </section>

      {/* Grafik Kurva & Distribusi Pemicu */}
      <BurnoutCharts sessions={store.sessions} />

      {/* Ringkasan 3 Baris & Resep Pemulihan Pribadi */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-card flex flex-col justify-between rounded-[28px] p-5 sm:p-6">
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#0A2239]">
                Ringkasan Mingguan 3 Baris
              </h2>
              <button
                type="button"
                onClick={handleCopySummary}
                className="chip-raised inline-flex min-h-[44px] items-center rounded-full px-4 py-1.5 text-xs font-semibold text-[#0A2239]"
              >
                {copiedSummary ? 'Tersalin ✓' : 'Salin Ringkasan'}
              </button>
            </div>
            <ul className="space-y-2.5 text-sm leading-relaxed text-[#0A2239]">
              {summary.lines.map((line, index) => (
                <li
                  key={index}
                  className="flex gap-3 rounded-2xl border border-[#CFE0EE] bg-[#F4F8FB] p-3.5"
                >
                  <span className="font-display mt-0.5 text-xs font-extrabold text-[#1B6391]">
                    0{index + 1}
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Maritime Navy Spotlight for Personal Recovery Recipe */}
        <section className="glass-card-dark flex flex-col justify-between rounded-[28px] p-5 text-white sm:p-6">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9FD8F0]">
                  Resep Pemulihan Pribadi
                </p>
                <h2 className="font-display mt-1 text-lg font-bold text-white">
                  Kombinasi yang paling membantumu lega
                </h2>
              </div>
              <img
                src="/mascots/turi.svg"
                alt="Turi membawa rekomendasi resep pemulihan"
                width={52}
                height={52}
                className="shrink-0"
              />
            </div>

            {bestRecipe ? (
              <div className="mt-4 space-y-3.5 rounded-2xl border border-white/15 bg-[#143A5E]/75 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-white">
                    {bestRecipe.pattern === 'box'
                      ? 'Box Breathing (4-4-4-4)'
                      : 'Relaksasi 4-7-8'}{' '}
                    + {soundLabel(bestRecipe.sound)}
                  </span>
                  <span className="rounded-full bg-[#9FD8F0]/20 px-3 py-0.5 text-xs font-semibold text-[#9FD8F0]">
                    {bestRecipe.count}x efektif
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#BBD9EC]">
                  {bestRecipe.matchedTrigger
                    ? `Paling sering memberi rasa lega saat pemicu ${bestRecipe.matchedTrigger} muncul.`
                    : 'Berdasarkan riwayat check-in Ruang Reda yang paling sering membuatmu lebih lega.'}
                </p>
                <Link
                  href={`/tenang?autostart=1&pattern=${bestRecipe.pattern}&sound=${bestRecipe.sound}`}
                  className="btn-embossed-sky inline-flex min-h-[44px] items-center rounded-full px-5 py-2 text-xs font-bold text-[#0A2947]"
                >
                  Coba Sekarang →
                </Link>
              </div>
            ) : (
              <div className="mt-4 space-y-3 rounded-2xl border border-dashed border-white/25 bg-[#143A5E]/45 p-4 text-xs text-[#BBD9EC]">
                <p>
                  Belum ada catatan check-in Ruang Reda. Selesaikan 1 putaran napas untuk menemukan kombinasi favoritmu.
                </p>
                <Link
                  href="/tenang"
                  className="btn-embossed-sky inline-flex min-h-[42px] items-center rounded-full px-4 py-2 font-bold text-[#0A2947]"
                >
                  Buka Ruang Reda →
                </Link>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Riwayat Sesi */}
      <section className="glass-card rounded-[28px] p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0A2239]">Riwayat Sesi</h2>
            <p className="text-xs text-[#47627A]">
              Klik kartu untuk melihat Peta Beban Pikiran dan mencentang ulang langkah mikro.
            </p>
          </div>
          <span className="rounded-full border border-[#CFE0EE] bg-[#F4F8FB] px-3 py-1 text-xs font-semibold tabular-nums text-[#47627A]">
            {store.sessions.length} sesi
          </span>
        </div>

        {store.sessions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CFE0EE] bg-[#F4F8FB] p-6 text-center text-sm text-[#47627A]">
            Riwayat sesi masih kosong.{' '}
            <Link href="/" className="font-semibold text-[#1B6391] underline">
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
                  className="rounded-2xl border border-[#CFE0EE] bg-[#F4F8FB]/85 transition"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : session.id)}
                    aria-expanded={isOpen}
                    className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#47627A]">
                        <span>{formatSessionDate(session.createdAt)}</span>
                        <span>·</span>
                        <span className="font-medium uppercase">{session.inputMode}</span>
                        {session.isDemo && (
                          <span className="rounded-full border border-[#BEDBEF] bg-[#DCEEF9] px-2.5 py-0.5 text-[10px] font-semibold text-[#1B6391]">
                            Contoh
                          </span>
                        )}
                        {session.breathingCompleted && (
                          <span className="rounded-full border border-[#B6E5DF] bg-[#E2F5F3] px-2.5 py-0.5 text-[10px] font-semibold text-[#146C65]">
                            {session.recoveryNote === 'lebih_lega'
                              ? 'Lebih lega'
                              : session.recoveryNote === 'lumayan_tenang'
                                ? 'Lumayan tenang'
                                : 'Sudah napas'}
                          </span>
                        )}
                      </div>
                      <p className="font-display text-sm font-bold text-[#0A2239]">
                        {session.analysis.emotionLabel}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {session.analysis.triggers.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-[#CFE0EE] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#47627A]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-bold tabular-nums ${tierBadgeStyle(
                          session.analysis.loadTier,
                        )}`}
                      >
                        {session.analysis.loadScore}/100
                      </span>
                      <span className="text-xs text-[#47627A]" aria-hidden="true">
                        {isOpen ? '▲' : '▼'}
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="space-y-4 border-t border-[#CFE0EE] bg-white/80 px-4 py-4 text-xs rounded-b-2xl">
                      <p className="leading-relaxed text-[#0A2239]">
                        “{session.transcript}”
                      </p>

                      {session.analysis.vocalNote && (
                        <p className="rounded-xl border border-[#BEDBEF] bg-[#DCEEF9]/60 px-3.5 py-2.5 text-[#0A2239]">
                          {session.analysis.vocalNote}
                        </p>
                      )}

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl border border-[#B6E5DF] bg-[#E2F5F3]/75 p-3.5">
                          <p className="mb-1.5 font-semibold text-[#146C65]">
                            Di Dalam Kendalimu
                          </p>
                          <ul className="space-y-1 text-[#0A2239]">
                            {session.analysis.inControl.map((item, idx) => (
                              <li key={idx}>• {item}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded-2xl border border-[#CFE0EE] bg-[#F4F8FB] p-3.5">
                          <p className="mb-1.5 font-semibold text-[#47627A]">
                            Lepaskan Dulu
                          </p>
                          <ul className="space-y-1 text-[#47627A]">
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
                          <p className="font-semibold text-[#0A2239]">Langkah Mikro</p>
                          <div className="space-y-1.5">
                            {session.analysis.microSteps.map((step) => (
                              <label
                                key={step.id}
                                className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#CFE0EE] bg-[#F4F8FB] p-3"
                              >
                                <input
                                  type="checkbox"
                                  checked={step.done}
                                  onChange={() => handleToggleStep(session.id, step.id)}
                                  className="mt-0.5 h-4 w-4 accent-[#1B6391]"
                                />
                                <span
                                  className={`flex-1 ${
                                    step.done
                                      ? 'text-[#47627A] line-through'
                                      : 'text-[#0A2239]'
                                  }`}
                                >
                                  {step.text}{' '}
                                  <span className="text-[#47627A]">
                                    ({step.durationLabel})
                                  </span>
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <p className="font-quote italic text-[#47627A]">
                          {session.analysis.reframe}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleDeleteSession(session.id)}
                          className="inline-flex min-h-[44px] items-center rounded-full border border-[#F2B89B] bg-[#FFF2EA] px-3.5 py-1.5 text-xs font-semibold text-[#B44318] transition hover:bg-[#FFE6D7]"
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
      <section className="glass-card rounded-[28px] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <img
              src="/mascots/piko.svg"
              alt="Piko menjaga privasi data lokal"
              width={52}
              height={52}
              className="hidden shrink-0 sm:block"
            />
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-[#0A2239]">
                Privasi &amp; Kontrol Data Local-First
              </h2>
              <p className="max-w-2xl text-xs leading-relaxed text-[#47627A]">
                Rekaman audio tidak pernah diunggah ke server. Seluruh riwayat sesi dan resep pemulihanmu tersimpan hanya di{' '}
                <code className="rounded bg-[#E9F2F8] px-1.5 py-0.5 font-medium text-[#0A2239]">
                  localStorage
                </code>{' '}
                browser ini.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleExportJson}
              className="chip-raised inline-flex min-h-[44px] items-center rounded-full px-4 py-2 font-semibold text-[#0A2239]"
            >
              Ekspor JSON
            </button>
            <button
              type="button"
              onClick={handleReloadDemo}
              className="chip-raised inline-flex min-h-[44px] items-center rounded-full px-4 py-2 font-medium text-[#47627A] hover:text-[#0A2239]"
            >
              Muat Data Contoh
            </button>

            {!confirmClearAll ? (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="inline-flex min-h-[44px] items-center rounded-full border border-[#F2B89B] bg-[#FFF2EA] px-4 py-2 font-semibold text-[#B44318] transition hover:bg-[#FFE6D7]"
              >
                Hapus Semua Data
              </button>
            ) : (
              <div className="flex items-center gap-1.5 rounded-full border border-[#F2B89B] bg-[#FFF2EA] px-3 py-1.5">
                <span className="font-medium text-[#0A2239]">Yakin hapus?</span>
                <button
                  type="button"
                  onClick={handleConfirmClearAll}
                  className="rounded-full bg-[#B44318] px-3 py-1 font-semibold text-white"
                >
                  Ya, Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="rounded-full px-2.5 py-1 font-medium text-[#47627A] hover:text-[#0A2239]"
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
