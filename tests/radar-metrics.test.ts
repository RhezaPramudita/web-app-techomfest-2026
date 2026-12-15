import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoStore } from '../src/lib/demo-data.ts';
import {
  buildLoadCurvePoints,
  buildSmoothCurvePath,
  buildTriggerDistribution,
  scoreToChartY,
} from '../src/lib/radar-metrics.ts';

test('buildLoadCurvePoints membatasi maks 10 titik dan aman pada 0 dan 1 sesi', () => {
  assert.deepEqual(buildLoadCurvePoints([]), []);

  const demo = createDemoStore();
  const single = buildLoadCurvePoints([demo.sessions[0]]);
  assert.equal(single.length, 1);
  assert.equal(Number.isFinite(single[0].x), true);
  assert.equal(Number.isFinite(single[0].y), true);

  const seven = buildLoadCurvePoints(demo.sessions, 10);
  assert.equal(seven.length, 7);
  assert.ok(seven[0].x < seven[6].x);
  assert.ok(buildSmoothCurvePath(seven).startsWith('M '));
  assert.ok(scoreToChartY(65) > scoreToChartY(100));
});

test('buildTriggerDistribution mengurutkan pemicu dari yang terbanyak dan menghitung persentase', () => {
  const demo = createDemoStore();
  const dist = buildTriggerDistribution(demo.sessions);
  assert.ok(dist.length > 0);
  assert.equal(dist[0].tag, '#Deadline');
  assert.ok(dist[0].count >= dist[1].count);
  assert.ok(dist[0].percentage > 0 && dist[0].percentage <= 100);
});
