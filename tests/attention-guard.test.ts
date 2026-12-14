import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ATTENTION_PRESETS,
  evaluateAttention,
  pruneSwitchTimestamps,
} from '../src/lib/attention-guard.ts';

test('pruneSwitchTimestamps membuang catatan pindah tab > 10 menit dan jitter waktu masa depan', () => {
  const now = 1_000_000;
  const pruned = pruneSwitchTimestamps(
    [now - 700_000, now - 600_000, now - 50_000, now - 10_000, now + 5_000],
    now,
  );
  assert.deepEqual(pruned, [now - 50_000, now - 10_000]);
});

test('evaluateAttention terpicu karena pindah_tab pada 3x pindah tab di mode demo', () => {
  const now = 1_000_000;
  const res = evaluateAttention({
    elapsedSec: 5,
    switchTimestamps: [now - 650_000, now - 20_000, now - 10_000, now - 2_000],
    now,
    mode: 'demo',
  });
  assert.equal(res.recentSwitches, 3);
  assert.equal(res.shouldIntervene, true);
  assert.equal(res.reason, 'pindah_tab');
  assert.equal(res.fragmentationScore, 100);
});

test('evaluateAttention terpicu karena durasi saat melewati batas nonstop', () => {
  const now = 1_000_000;
  const res = evaluateAttention({
    elapsedSec: ATTENTION_PRESETS.normal.maxMinutes * 60,
    switchTimestamps: [],
    now,
    mode: 'normal',
  });
  assert.equal(res.recentSwitches, 0);
  assert.equal(res.shouldIntervene, true);
  assert.equal(res.reason, 'durasi');
  assert.equal(res.fragmentationScore, 100);
});

test('evaluateAttention tetap aman di bawah ambang dan skor terkunci 0..100', () => {
  const now = 1_000_000;
  const res = evaluateAttention({
    elapsedSec: -10,
    switchTimestamps: [now - 1_000],
    now,
    mode: 'normal',
  });
  assert.equal(res.shouldIntervene, false);
  assert.equal(res.reason, undefined);
  assert.ok(res.fragmentationScore >= 0 && res.fragmentationScore <= 100);
});