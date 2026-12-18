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

function tierTextClass(tier: LoadTier): string {
  if (tier === 'tinggi') return 'text-[#B44318]';
  if (tier === 'sedang') return 'text-[#8F4F06]';
  return 'text-[#146C65]';
}

function tierDotRing(tier: LoadTier): string {
  if (tier === 'tinggi') return '#E06D44';
  if (tier === 'sedang') return '#D97706';
  return '#1FB5A3';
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
      <section className="glass-card min-w-0 rounded-[28px] p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0A2239]">
              Kurva Beban Kognitif
            </h2>
            <p className="text-xs text-[#47627A]">
              Maksimal 10 sesi terbaru dengan batas Zona Waspada (65).
            </p>
          </div>
          {activePoint && (
            <div className="rounded-2xl border border-[#CFE0EE] bg-[#F4F8FB] px-3.5 py-2 text-right text-xs">
              <p className="font-semibold text-[#0A2239]">
                {activePoint.fullDate} ·{' '}
                <span className={tierTextClass(activePoint.tier)}>
                  Skor {activePoint.score}
                </span>
              </p>
              <p className="text-[11px] text-[#47627A]">
                {activePoint.emotionLabel} · {activePoint.triggers.slice(0, 2).join(' ')}
              </p>
            </div>
          )}
        </div>

        {points.length === 0 ? (
          <div className="flex h-52 items-center justify-center rounded-2xl border border-dashed border-[#CFE0EE] bg-[#F4F8FB] px-4 text-center text-sm text-[#47627A]">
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
                  <stop offset="0%" stopColor="#9FD8F0" stopOpacity="0.52" />
                  <stop offset="100%" stopColor="#9FD8F0" stopOpacity="0.03" />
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
                      stroke="#DCE9F2"
                      strokeWidth="1.2"
                    />
                    <text
                      x={CHART_VIEWBOX.padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="#47627A"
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
                stroke="#E06D44"
                strokeOpacity="0.8"
                strokeWidth="1.4"
                strokeDasharray="5 5"
              />
              <text
                x={CHART_VIEWBOX.padLeft - 8}
                y={alertY + 4}
                textAnchor="end"
                fill="#B44318"
                fontSize="11"
                fontWeight="600"
              >
                65
              </text>
              <text
                x={CHART_VIEWBOX.width - CHART_VIEWBOX.padRight}
                y={alertY - 6}
                textAnchor="end"
                fill="#B44318"
                fontSize="10.5"
                fontWeight="600"
              >
                Zona Waspada (65)
              </text>

              {areaPath && <path d={areaPath} fill="url(#reda-curve-area)" />}
              {points.length >= 2 && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#1B6391"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              )}

              {points.map((pt) => {
                const isSelected = activePoint?.id === pt.id;
                const color = tierDotRing(pt.tier);
                return (
                  <g key={pt.id}>
                    <text
                      x={pt.x}
                      y={CHART_VIEWBOX.height - 10}
                      textAnchor="middle"
                      fill="#47627A"
                      fontSize="10.5"
                    >
                      {pt.shortDate}
                    </text>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 7 : 5.2}
                      fill="#FFFFFF"
                      stroke={color}
                      strokeWidth={isSelected ? 3.2 : 2.5}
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
      <section className="glass-card min-w-0 rounded-[28px] p-5 sm:p-6">
        <div className="mb-4">
          <h2 className="font-display text-lg font-bold text-[#0A2239]">
            Distribusi Pemicu Stres
          </h2>
          <p className="text-xs text-[#47627A]">
            Tag pemicu yang paling sering muncul dalam catatanmu.
          </p>
        </div>

        {triggerItems.length === 0 ? (
          <div className="flex h-52 items-center justify-center rounded-2xl border border-dashed border-[#CFE0EE] bg-[#F4F8FB] px-4 text-center text-sm text-[#47627A]">
            Belum ada pemicu tercatat.
          </div>
        ) : (
          <div className="space-y-3.5">
            {triggerItems.map((item, idx) => (
              <div key={item.tag} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0A2239]">{item.tag}</span>
                  <span className="tabular-nums text-[#47627A]">
                    {item.count}x · {item.percentage}%
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-[#E9F2F8]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      idx === 0
                        ? 'bg-gradient-to-r from-[#0A2947] to-[#1B6391]'
                        : idx === 1
                          ? 'bg-[#1B6391]/80'
                          : 'bg-[#1FB5A3]/80'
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
