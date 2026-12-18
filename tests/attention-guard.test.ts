import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ATTENTION_LIMITS,
  evaluateAttention,
  pruneSwitchTimestamps,
  sanitizeAttentionLimits,
} from '../src/lib/attention-guard.ts';

test('pruneSwitchTimestamps membuang catatan pindah tab > 10 menit dan jitter waktu masa depan', () => {
  const now = 1_000_000;
  const pruned = pruneSwitchTimestamps(
    [now - 700_000, now - 600_000, now - 50_000, now - 10_000, now + 5_000],
    now,
  );
  assert.deepEqual(pruned, [now - 50_000, now - 10_000]);
});

test('evaluateAttention terpicu karena pindah_tab saat mencapai batas 12x pindah tab dalam 10 menit', () => {
  const now = 1_000_000;
  const recentSwitches = Array.from(
    { length: ATTENTION_LIMITS.maxSwitches },
    (_, i) => now - (i + 1) * 5_000,
  );
  const res = evaluateAttention({
    elapsedSec: 60,
    switchTimestamps: [now - 650_000, ...recentSwitches],
    now,
  });
  assert.equal(res.recentSwitches, ATTENTION_LIMITS.maxSwitches);
  assert.equal(res.shouldIntervene, true);
  assert.equal(res.reason, 'pindah_tab');
  assert.equal(res.fragmentationScore, 100);
});

test('evaluateAttention terpicu karena durasi saat melewati batas nonstop', () => {
  const now = 1_000_000;
  const res = evaluateAttention({
    elapsedSec: ATTENTION_LIMITS.maxMinutes * 60,
    switchTimestamps: [],
    now,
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
  });
  assert.equal(res.shouldIntervene, false);
  assert.equal(res.reason, undefined);
  assert.ok(res.fragmentationScore >= 0 && res.fragmentationScore <= 100);
});

test('sanitizeAttentionLimits mengunci batas kustom dan evaluateAttention menghormati pilihan pengguna', () => {
  assert.deepEqual(sanitizeAttentionLimits({ maxMinutes: 0, maxSwitches: 999 }), {
    maxMinutes: 1,
    maxSwitches: 60,
    windowMs: 600_000,
  });

  const now = 1_000_000;
  const res = evaluateAttention({
    elapsedSec: 25 * 60,
    switchTimestamps: [],
    now,
    limits: { maxMinutes: 25, maxSwitches: 8 },
  });
  assert.equal(res.shouldIntervene, true);
  assert.equal(res.reason, 'durasi');
  assert.equal(res.fragmentationScore, 100);
});
