'use client';

import { useMemo, useState } from 'react';
import {
  buildLoadCurvePoints,
  buildSmoothCurvePath,
  buildTriggerDistribution,
  CHART_VIEWBOX,
  scoreToChartY,
} from '@/lib/radar-metrics';
import type { LoadTier, UnloadSession } from '@/lib/types';

function tierStroke(tier: LoadTier): string {
  if (tier === 'tinggi') return '#FB7185';
  if (tier === 'sedang') return '#F59E0B';
  return '#2DD4BF';
}

export default function BurnoutCharts({ sessions }: { sessions: UnloadSession[] }) {
  const points = useMemo(() => buildLoadCurvePoints(sessions, 10), [sessions]);
  const linePath = useMemo(() => buildSmoothCurvePath(points), [points]);
  const triggerItems = useMemo(() => buildTriggerDistribution(sessions), [sessions]);

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const activePoint =
    points.find((p) => p.id === hoveredId) ?? points[points.length - 1] ?? null;

  const baselineY = CHART_VIEWBOX.height - CHART_VIEWBOX.padBottom;
  const areaPath =
    points.length >= 2
      ? `${linePath} L ${points[points.length - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`
      : '';
  const alertY = scoreToChartY(65);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.35fr_0.95fr]">
      {/* Kurva Beban Kognitif */}
      <section className="rounded-3xl border border-[rgba(148,197,224,0.12)] bg-[#0E1C29]/90 p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#EEF5FA]">
              Kurva Beban Kognitif
            </h2>
            <p className="text-xs text-[#94A9BC]">
              Maksimal 10 sesi terbaru dengan batas Zona Waspada (65).
            </p>
          </div>
          {activePoint && (
            <div className="rounded-xl border border-[rgba(148,197,224,0.16)] bg-[#07111A]/85 px-3 py-1.5 text-right text-xs">
              <p className="font-medium text-[#EEF5FA]">
                {activePoint.fullDate} ·{' '}
                <span style={{ color: tierStroke(activePoint.tier) }}>
                  Skor {activePoint.score}
                </span>
              </p>
              <p className="text-[11px] text-[#94A9BC]">
                {activePoint.emotionLabel} · {activePoint.triggers.slice(0, 2).join(' ')}
              </p>
            </div>
          )}
        </div>

        {points.length === 0 ? (
          <div className="flex h-52 items-center justify-center rounded-2xl border border-dashed border-[rgba(148,197,224,0.16)] bg-[#07111A]/40 px-4 text-center text-sm text-[#94A9BC]">
            Belum ada sesi untuk digambarkan. Rekam curhat pertamamu di halaman Curhat.
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${CHART_VIEWBOX.width} ${CHART_VIEWBOX.height}`}
              className="h-auto w-full min-w-[440px]"
              role="img"
              aria-label="Grafik kurva skor beban kognitif"
            >
              <defs>
                <linearGradient id="reda-curve-area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Garis referensi sumbu Y */}
              {[0, 35, 100].map((val) => {
                const y = scoreToChartY(val);
                return (
                  <g key={val}>
                    <line
                      x1={CHART_VIEWBOX.padLeft}
                      y1={y}
                      x2={CHART_VIEWBOX.width - CHART_VIEWBOX.padRight}
                      y2={y}
                      stroke="rgba(148, 197, 224, 0.1)"
                      strokeWidth="1"
                    />
                    <text
                      x={CHART_VIEWBOX.padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="#94A9BC"
                      fontSize="11"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Garis Zona Waspada 65 */}
              <line
                x1={CHART_VIEWBOX.padLeft}
                y1={alertY}
                x2={CHART_VIEWBOX.width - CHART_VIEWBOX.padRight}
                y2={alertY}
                stroke="#FB7185"
                strokeOpacity="0.65"
                strokeWidth="1.25"
                strokeDasharray="5 5"
              />
              <text
                x={CHART_VIEWBOX.padLeft - 8}
                y={alertY + 4}
                textAnchor="end"
                fill="#FB7185"
                fontSize="11"
              >
                65
              </text>
              <text
                x={CHART_VIEWBOX.width - CHART_VIEWBOX.padRight}
                y={alertY - 6}
                textAnchor="end"
                fill="#FB7185"
                fontSize="10"
              >
                Zona Waspada (65)
              </text>

              {areaPath && <path d={areaPath} fill="url(#reda-curve-area)" />}
              {points.length >= 2 && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              )}

              {points.map((pt) => {
                const isSelected = activePoint?.id === pt.id;
                const color = tierStroke(pt.tier);
                return (
                  <g key={pt.id}>
                    <text
                      x={pt.x}
                      y={CHART_VIEWBOX.height - 10}
                      textAnchor="middle"
                      fill="#94A9BC"
                      fontSize="10.5"
                    >
                      {pt.shortDate}
                    </text>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 7 : 5}
                      fill="#07111A"
                      stroke={color}
                      strokeWidth={isSelected ? 3 : 2.25}
                      tabIndex={0}
                      className="cursor-pointer outline-none"
                      aria-label={`${pt.fullDate}, skor beban ${pt.score}`}
                      onMouseEnter={() => setHoveredId(pt.id)}
                      onFocus={() => setHoveredId(pt.id)}
                      onClick={() => setHoveredId(pt.id)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </section>

      {/* Distribusi Pemicu */}
      <section className="rounded-3xl border border-[rgba(148,197,224,0.12)] bg-[#0E1C29]/90 p-5 sm:p-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-[#EEF5FA]">
            Distribusi Pemicu Stres
          </h2>
          <p className="text-xs text-[#94A9BC]">
            Tag pemicu yang paling sering muncul dalam catatanmu.
          </p>
        </div>

        {triggerItems.length === 0 ? (
          <div className="flex h-52 items-center justify-center rounded-2xl border border-dashed border-[rgba(148,197,224,0.16)] bg-[#07111A]/40 px-4 text-center text-sm text-[#94A9BC]">
            Belum ada pemicu tercatat.
          </div>
        ) : (
          <div className="space-y-3.5">
            {triggerItems.map((item, idx) => (
              <div key={item.tag} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#EEF5FA]">{item.tag}</span>
                  <span className="tabular-nums text-[#94A9BC]">
                    {item.count}x · {item.percentage}%
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#07111A]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      idx === 0
                        ? 'bg-gradient-to-r from-[#2DD4BF] to-[#38BDF8]'
                        : 'bg-[#38BDF8]/65'
                    }`}
                    style={{ width: `${Math.max(8, item.percentage)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
