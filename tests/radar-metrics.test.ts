import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLoadCurvePoints,
  buildSmoothCurvePath,
  buildTriggerDistribution,
  scoreToChartY,
} from '../src/lib/radar-metrics.ts';
import { scoreToTier, type TriggerTag, type UnloadSession } from '../src/lib/types.ts';

function makeSession(
  id: string,
  daysAgo: number,
  loadScore: number,
  triggers: TriggerTag[],
): UnloadSession {
  const created = new Date(Date.now() - daysAgo * 86_400_000).toISOString();
  return {
    id,
    createdAt: created,
    inputMode: 'text',
    transcript: 'Catatan curhat harian pengguna.',
    analysis: {
      isCrisis: false,
      loadScore,
      loadTier: scoreToTier(loadScore),
      emotionLabel: 'Tegang',
      summary: 'Ringkasan beban.',
      triggers,
      inControl: ['Atur prioritas', 'Istirahat sejenak'],
      letGo: ['Ekspektasi sempurna', 'Pesan di luar jam kerja'],
      microSteps: [{ id: 'step-1', text: 'Minum air', durationLabel: '2 menit', done: false }],
      reframe: 'Cukup satu langkah pelan.',
      source: 'local',
    },
    breathingCompleted: false,
  };
}

test('buildLoadCurvePoints membatasi maks 10 titik dan aman pada 0 dan 1 sesi', () => {
  assert.deepEqual(buildLoadCurvePoints([]), []);

  const sessions = [
    makeSession('s-1', 6, 54, ['#Deadline']),
    makeSession('s-2', 5, 82, ['#Deadline', '#KurangTidur']),
    makeSession('s-3', 4, 61, ['#LayarBerlebih']),
    makeSession('s-4', 3, 79, ['#Deadline']),
    makeSession('s-5', 2, 68, ['#Overthinking']),
    makeSession('s-6', 1, 31, ['#Lainnya']),
    makeSession('s-7', 0, 46, ['#Deadline']),
  ];

  const single = buildLoadCurvePoints([sessions[0]]);
  assert.equal(single.length, 1);
  assert.equal(Number.isFinite(single[0].x), true);
  assert.equal(Number.isFinite(single[0].y), true);

  const seven = buildLoadCurvePoints(sessions, 10);
  assert.equal(seven.length, 7);
  assert.ok(seven[0].x < seven[6].x);
  assert.ok(buildSmoothCurvePath(seven).startsWith('M '));
  assert.ok(scoreToChartY(65) > scoreToChartY(100));
});

test('buildTriggerDistribution mengurutkan pemicu dari yang terbanyak dan menghitung persentase', () => {
  const sessions = [
    makeSession('s-1', 2, 78, ['#Deadline', '#KurangTidur']),
    makeSession('s-2', 1, 64, ['#Deadline', '#Organisasi']),
    makeSession('s-3', 0, 52, ['#Deadline']),
  ];
  const dist = buildTriggerDistribution(sessions);
  assert.ok(dist.length > 0);
  assert.equal(dist[0].tag, '#Deadline');
  assert.ok(dist[0].count >= dist[1].count);
  assert.ok(dist[0].percentage > 0 && dist[0].percentage <= 100);
});
