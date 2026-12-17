'use client';

import Link from 'next/link';
import { CRISIS_RESOURCES } from '@/lib/crisis-guard';
import {
  releaseLetGoItem,
  toggleMicroStep,
  type BestRecoveryRecipe,
} from '@/lib/storage';
import type { LoadTier, UnloadSession } from '@/lib/types';

interface MentalLoadResultProps {
  session: UnloadSession;
  bestRecipe: BestRecoveryRecipe | null;
  onNewSession: () => void;
  onSessionChange: (updated: UnloadSession) => void;
}

function tierConfig(tier: LoadTier) {
  if (tier === 'tinggi') {
    return {
      label: 'Beban Tinggi · 65-100',
      stroke: '#E06D44',
      badgeClass: 'border-[#F8D0BA] bg-[#FFF2EA] text-[#B44318]',
    };
  }
  if (tier === 'sedang') {
    return {
      label: 'Beban Sedang · 35-64',
      stroke: '#D97706',
      badgeClass: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]',
    };
  }
  return {
    label: 'Beban Ringan · 0-34',
    stroke: '#1FB5A3',
    badgeClass: 'border-[#B6E5DF] bg-[#E2F5F3] text-[#146C65]',
  };
}

function formatRecipeLabel(recipe: BestRecoveryRecipe | null): string {
  const patternLabel =
    recipe?.pattern === '478' ? 'Relaksasi 4-7-8' : 'Box Breathing';
  const soundMap = {
    rain: 'Hujan Lembut',
    ocean: 'Laut Dalam',
    brown: 'Brown Noise',
    none: 'Hening',
  };
  const soundLabel = soundMap[recipe?.sound ?? 'rain'];
  return `${patternLabel} + ${soundLabel}`;
}

function SemiGauge({ score, stroke }: { score: number; stroke: string }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 104;
  const cx = 130;
  const cy = 128;
  const halfCircumference = Math.PI * r;
  const filled = (clamped / 100) * halfCircumference;

  // Angle goes from PI (left, 0) to 0 (right, 100)
  const angleRad = Math.PI * (1 - clamped / 100);
  const knobX = cx + r * Math.cos(angleRad);
  const knobY = cy - r * Math.sin(angleRad);

  return (
    <div className="relative mx-auto flex w-full max-w-[260px] flex-col items-center">
      <svg
        viewBox="0 0 260 146"
        className="h-auto w-full"
        role="img"
        aria-label={`Skor beban pikiran ${clamped} dari 100`}
      >
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="#DCE9F2"
          strokeWidth="17"
          strokeLinecap="round"
        />
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={stroke}
          strokeWidth="17"
          strokeLinecap="round"
          strokeDasharray={`${filled.toFixed(1)} ${halfCircumference.toFixed(1)}`}
        />
        <circle
          cx={knobX}
          cy={knobY}
          r="8.5"
          fill="#FFFFFF"
          stroke={stroke}
          strokeWidth="4"
        />
      </svg>

      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-col items-center text-center">
        <span className="font-display text-5xl font-extrabold leading-none tracking-tight text-[#0A2239] tabular-nums">
          {clamped}
        </span>
        <span className="mt-1 text-xs font-medium text-[#47627A]">
          dari 100 indeks beban
        </span>
      </div>
    </div>
  );
}

export default function MentalLoadResult({
  session,
  bestRecipe,
  onNewSession,
  onSessionChange,
}: MentalLoadResultProps) {
  const { analysis } = session;
  const releasedSet = new Set(session.releasedLetGo ?? []);
  const releasedCount = releasedSet.size;
  const tier = tierConfig(analysis.loadTier);

  const recipePattern = bestRecipe?.pattern ?? 'box';
  const recipeSound =
    bestRecipe && bestRecipe.sound !== 'none' ? bestRecipe.sound : 'rain';
  const tenangHref = `/tenang?session=${encodeURIComponent(session.id)}&autostart=1&pattern=${recipePattern}&sound=${recipeSound}`;

  const handleToggleStep = (stepId: string) => {
    const nextStore = toggleMicroStep(session.id, stepId);
    const updated = nextStore.sessions.find((s) => s.id === session.id);
    if (updated) onSessionChange(updated);
  };

  const handleReleaseItem = (index: number) => {
    const nextStore = releaseLetGoItem(session.id, index);
    const updated = nextStore.sessions.find((s) => s.id === session.id);
    if (updated) onSessionChange(updated);
  };

  const handleOpenDimMode = () => {
    window.dispatchEvent(new CustomEvent('reda:open-dim-mode'));
  };

  /* ---------------------------------------------------------------------- */
  /* CRISIS SAFETY VIEW (isCrisis === true)                                 */
  /* ---------------------------------------------------------------------- */
  if (analysis.isCrisis) {
    return (
      <section
        aria-label="Kartu Keamanan Krisis"
        className="mx-auto w-full max-w-[1380px] space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onNewSession}
            className="chip-raised inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-[#0A2239]"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M19 12H5M11 6l-6 6 6 6"
                stroke="#0A2239"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Kembali ke Studio Curhat
          </button>

          <span className="inline-flex items-center rounded-full border border-[#F8D0BA] bg-[#FFF2EA] px-3.5 py-1.5 text-xs font-semibold text-[#B44318]">
            Deteksi Lokal · Mode Keamanan Aktif
          </span>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[0.9fr_1.35fr]">
          {/* Left: Piko Warm Support Companion Card */}
          <div className="glass-card-coral rounded-[28px] p-6 sm:p-8">
            <img
              src="/mascots/piko.svg"
              alt="Piko si Walrus menemani dengan tenang"
              width={112}
              height={112}
              className="animate-bob mb-5"
            />
            <h1 className="font-display text-2xl font-bold leading-snug tracking-tight text-[#B44318] sm:text-3xl">
              Kamu tidak harus melewati rasa berat ini sendirian.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#47627A] sm:text-[15px]">
              Piko dan Reda menghentikan langkah mikro biasa sementara demi keselamatanmu. Tidak ada transkrip yang dikirim ke luar perangkat. Silakan hubungi layanan pendampingan resmi di samping ini.
            </p>

            <div className="mt-6 space-y-3">
              <Link
                href="/tenang?autostart=1&pattern=box&sound=rain"
                className="btn-embossed-navy flex min-h-[48px] w-full items-center justify-center rounded-full px-5 py-3 text-sm font-bold text-white"
              >
                Napas 60 Detik Sambil Menunggu
              </Link>
              <button
                type="button"
                onClick={handleOpenDimMode}
                className="chip-raised flex min-h-[46px] w-full items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold text-[#0A2239]"
              >
                Aktifkan Mode Layar Redup
              </button>
            </div>
          </div>

          {/* Right: Official Indonesian Crisis Resources */}
          <div className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0A2239]">
              Layanan Bantuan Resmi Indonesia
            </h2>
            {CRISIS_RESOURCES.map((res) => (
              <article
                key={res.name}
                className="glass-card flex flex-col justify-between gap-4 rounded-[22px] p-5 sm:flex-row sm:items-center sm:p-6"
              >
                <div className="space-y-1">
                  <h3 className="font-display text-base font-bold text-[#0A2239] sm:text-lg">
                    {res.name}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#47627A]">
                    {res.note}
                  </p>
                </div>
                {res.href ? (
                  <a
                    href={res.href}
                    target={res.href.startsWith('http') ? '_blank' : undefined}
                    rel={
                      res.href.startsWith('http') ? 'noopener noreferrer' : undefined
                    }
                    className="btn-embossed-sky inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full px-5 py-2.5 text-xs font-bold text-[#0A2947] sm:text-sm"
                  >
                    {res.contact}
                  </a>
                ) : (
                  <span className="inline-flex min-h-[44px] shrink-0 items-center rounded-full bg-[#DCEEF9] px-4 py-2 text-xs font-bold text-[#0A2947]">
                    {res.contact}
                  </span>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* NORMAL ASYMMETRIC BENTO VIEW                                           */
  /* ---------------------------------------------------------------------- */
  return (
    <section
      aria-label="Peta Beban Pikiran"
      className="mx-auto w-full max-w-[1380px] space-y-5 px-4 py-5 sm:px-6 lg:px-10 lg:py-7"
    >
      {/* Top Action & Transparency Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onNewSession}
            className="chip-raised inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-[#0A2239]"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M19 12H5M11 6l-6 6 6 6"
                stroke="#0A2239"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Curhat Sesi Baru
          </button>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A2239] sm:text-[26px]">
            Peta Beban Pikiran
          </h1>
        </div>

        <span className="inline-flex items-center rounded-full border border-[#CFE0EE] bg-[#E9F2F8] px-3.5 py-1.5 text-xs font-medium text-[#47627A]">
          Sumber: {analysis.source === 'ai' ? 'Analisis AI (Gemini 2.5 Flash)' : 'Analisis Lokal'} · Tersimpan lokal
        </span>
      </div>

      {/* ROW 1: Asymmetric 3-Column Bento (Gauge + Seafoam Kendali + Maritime Recovery Spotlight) */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-[1.08fr_1.28fr_0.86fr]">
        {/* Module 1A: Score Gauge + Summary + Triggers + Vocal Strip */}
        <article className="glass-card flex flex-col justify-between gap-4 rounded-[28px] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0A2239]">
              {analysis.emotionLabel}
            </h2>
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${tier.badgeClass}`}
            >
              {tier.label}
            </span>
          </div>

          <SemiGauge score={analysis.loadScore} stroke={tier.stroke} />

          <p className="text-sm leading-relaxed text-[#47627A]">
            {analysis.summary}
          </p>

          <div className="flex flex-wrap gap-2">
            {analysis.triggers.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-[#E9F2F8] px-3 py-1 text-xs font-semibold text-[#0A2239]"
              >
                {tag}
              </span>
            ))}
          </div>

          {(analysis.vocalNote || session.audioMetrics) && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#CFE0EE] bg-[#DCEEF9]/80 px-3.5 py-2.5 text-xs text-[#1B6391]">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              >
                <path
                  d="M4 12h2M8 7v10M12 4v16M16 8v8M20 12h-1"
                  stroke="#1B6391"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              <p className="leading-relaxed">
                {analysis.vocalNote ??
                  `Suara lokal: ${session.audioMetrics?.estimatedWpm ?? 0} kpm · jeda ${Math.round((session.audioMetrics?.pauseRatio ?? 0) * 100)}%`}
              </p>
            </div>
          )}
        </article>

        {/* Module 1B: Seafoam Di Dalam Kendalimu (+ Bubu) */}
        <article className="glass-card-seafoam flex flex-col gap-3.5 rounded-[28px] p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#146C65]">
                Pilah Kendali · Bagian 1
              </p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#0A2239]">
                Di Dalam Kendalimu
              </h2>
            </div>
            <img
              src="/mascots/bubu.svg"
              alt="Bubu si Gurita membantu memilah kendali"
              width={62}
              height={62}
              className="animate-bob shrink-0"
            />
          </div>

          <ul className="space-y-3">
            {analysis.inControl.map((item, idx) => (
              <li
                key={idx}
                className="chip-raised flex items-start gap-3 rounded-2xl px-4 py-3.5 text-sm leading-relaxed text-[#0A2239]"
              >
                <span
                  aria-hidden="true"
                  className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#1FB5A3]"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </article>

        {/* Module 1C: Maritime Navy Recovery Spotlight (+ Turi + Fraunces Quote) */}
        <article className="glass-card-dark flex flex-col justify-between gap-5 rounded-[28px] p-6 text-white md:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-[#BBD9EC]">
              Pesan Tenang dari Turi
            </span>
            <img
              src="/mascots/turi.svg"
              alt="Turi si Penyu mengajak istirahat 60 detik"
              width={66}
              height={66}
              className="animate-bob shrink-0"
            />
          </div>

          <blockquote className="font-quote text-xl italic leading-relaxed text-[#9FD8F0] sm:text-[22px]">
            &ldquo;{analysis.reframe}&rdquo;
          </blockquote>

          <div className="space-y-2.5">
            <Link
              href={tenangHref}
              className="btn-embossed-sky flex min-h-[48px] w-full items-center justify-center rounded-full px-5 py-3 text-sm font-bold text-[#0A2947]"
            >
              Istirahat 60 Detik
            </Link>
            <p className="text-center text-xs text-[#BBD9EC]">
              Resep andalanmu: {formatRecipeLabel(bestRecipe)}
            </p>
            <Link
              href="/radar"
              className="flex min-h-[42px] w-full items-center justify-center rounded-full border border-white/15 bg-[#143A5E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1C4D7A]"
            >
              Buka Radar Burnout
            </Link>
          </div>
        </article>
      </div>

      {/* ROW 2: Asymmetric 2-Column (Lepaskan Dulu + Langkah Mikro Adaptif) */}
      <div className="grid gap-5 lg:grid-cols-[1.08fr_1fr]">
        {/* Module 2A: Lepaskan Dulu */}
        <article className="glass-card space-y-4 rounded-[28px] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0A2239]">
              Lepaskan Dulu
            </h2>
            <span
              aria-live="polite"
              className="rounded-full bg-[#E2F5F3] px-3 py-1 text-xs font-semibold text-[#146C65]"
            >
              {releasedCount} beban dilepaskan
            </span>
          </div>

          <ul className="space-y-3">
            {analysis.letGo.map((item, idx) => {
              const isReleased = releasedSet.has(idx);
              return (
                <li
                  key={idx}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border border-[#CFE0EE] bg-[#F4F8FB] px-4 py-3.5 sm:flex-row sm:items-center ${
                    isReleased ? 'release-out' : ''
                  }`}
                >
                  <span
                    className={`text-sm leading-relaxed ${
                      isReleased
                        ? 'text-[#47627A] line-through'
                        : 'text-[#0A2239]'
                    }`}
                  >
                    {item}
                  </span>
                  <button
                    type="button"
                    disabled={isReleased}
                    onClick={() => handleReleaseItem(idx)}
                    className={`inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-full px-4 py-1.5 text-xs font-semibold ${
                      isReleased
                        ? 'border border-[#CFE0EE] bg-[#E9F2F8] text-[#47627A]'
                        : 'chip-raised text-[#0A2239]'
                    }`}
                  >
                    {isReleased ? 'Dilepaskan' : 'Lepaskan'}
                  </button>
                </li>
              );
            })}
          </ul>
        </article>

        {/* Module 2B: Link Water Langkah Mikro Adaptif (Maks. 2) */}
        <article className="glass-card-link space-y-4 rounded-[28px] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0A2239]">
              Langkah Mikro (Maks. 2)
            </h2>
            {analysis.loadScore >= 75 && (
              <span className="rounded-full border border-[#F8D0BA] bg-[#FFF2EA] px-3 py-1 text-xs font-semibold text-[#B44318]">
                Beban &gt;= 75: Rem darurat
              </span>
            )}
          </div>

          {analysis.loadScore >= 75 && (
            <p className="text-xs leading-relaxed text-[#47627A]">
              Beban &gt;= 75: Reda memprioritaskan rem darurat dan pemulihan sebelum menambah pekerjaan baru.
            </p>
          )}

          <div className="space-y-3">
            {analysis.microSteps.map((step) => (
              <label
                key={step.id}
                className="chip-raised flex min-h-[56px] items-center justify-between gap-3 rounded-2xl px-4 py-3.5"
              >
                <span className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={step.done}
                    onChange={() => handleToggleStep(step.id)}
                    className="mt-0.5 h-5 w-5 shrink-0 rounded accent-[#0A2947]"
                  />
                  <span
                    className={`text-sm leading-relaxed ${
                      step.done
                        ? 'text-[#47627A] line-through'
                        : 'font-medium text-[#0A2239]'
                    }`}
                  >
                    {step.text}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-[#E9F2F8] px-3 py-1 text-xs font-semibold text-[#0A2239]">
                  {step.durationLabel}
                </span>
              </label>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
