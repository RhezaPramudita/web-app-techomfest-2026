import type { LoadTier, UnloadSession } from './types.ts';

export interface ChartPoint {
  id: string;
  x: number;
  y: number;
  score: number;
  tier: LoadTier;
  emotionLabel: string;
  triggers: string[];
  shortDate: string;
  fullDate: string;
}

export interface TriggerDistributionItem {
  tag: string;
  count: number;
  percentage: number;
}

export const CHART_VIEWBOX = {
  width: 640,
  height: 230,
  padLeft: 38,
  padRight: 20,
  padTop: 18,
  padBottom: 34,
} as const;

export function scoreToChartY(score: number): number {
  const clamped = Math.min(100, Math.max(0, score));
  const plotHeight = CHART_VIEWBOX.height - CHART_VIEWBOX.padTop - CHART_VIEWBOX.padBottom;
  return CHART_VIEWBOX.padTop + ((100 - clamped) / 100) * plotHeight;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
}

function formatFullDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildLoadCurvePoints(sessions: UnloadSession[], maxPoints = 10): ChartPoint[] {
  if (sessions.length === 0) return [];
  const chronological = [...sessions]
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    .slice(-maxPoints);

  const plotWidth = CHART_VIEWBOX.width - CHART_VIEWBOX.padLeft - CHART_VIEWBOX.padRight;

  return chronological.map((s, idx) => {
    const x =
      chronological.length === 1
        ? CHART_VIEWBOX.padLeft + plotWidth / 2
        : CHART_VIEWBOX.padLeft + (idx / (chronological.length - 1)) * plotWidth;
    const score = Math.round(Math.min(100, Math.max(0, s.analysis.loadScore)));
    return {
      id: s.id,
      x: Number(x.toFixed(1)),
      y: Number(scoreToChartY(score).toFixed(1)),
      score,
      tier: s.analysis.loadTier,
      emotionLabel: s.analysis.emotionLabel,
      triggers: s.analysis.triggers,
      shortDate: formatShortDate(s.createdAt),
      fullDate: formatFullDate(s.createdAt),
    };
  });
}

export function buildSmoothCurvePath(points: ChartPoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midX = Number(((p0.x + p1.x) / 2).toFixed(1));
    path += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return path;
}

export function buildTriggerDistribution(sessions: UnloadSession[]): TriggerDistributionItem[] {
  if (sessions.length === 0) return [];
  const counts = new Map<string, number>();
  let totalMentions = 0;

  for (const s of sessions) {
    for (const tag of s.analysis.triggers) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
      totalMentions += 1;
    }
  }

  if (totalMentions === 0) return [];

  return Array.from(counts.entries())
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0]);
    })
    .map(([tag, count]) => ({
      tag,
      count,
      percentage: Math.round((count / totalMentions) * 100),
    }));
}
