import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BREATHING_PATTERNS,
  getAmbientSoundLabel,
  getBreathingSnapshot,
} from '../src/lib/breathing.ts';

test('BREATHING_PATTERNS memiliki total durasi 64 dtk untuk Box dan 57 dtk untuk 4-7-8', () => {
  assert.equal(BREATHING_PATTERNS.box.totalDurationSec, 64);
  assert.equal(BREATHING_PATTERNS['478'].totalDurationSec, 57);
});

test('getBreathingSnapshot menghitung fase, skala orb, dan penyelesaian dengan akurat', () => {
  const start = getBreathingSnapshot('box', 0);
  assert.equal(start.phase.key, 'inhale');
  assert.equal(start.cycleIndex, 1);
  assert.equal(start.completed, false);

  const hold = getBreathingSnapshot('478', 5);
  assert.equal(hold.phase.key, 'hold1');
  assert.equal(hold.breathScale, 1.0);

  const exhale = getBreathingSnapshot('478', 12);
  assert.equal(exhale.phase.key, 'exhale');
  assert.ok(exhale.breathScale < 1 && exhale.breathScale >= 0.58);

  const done = getBreathingSnapshot('478', 57);
  assert.equal(done.completed, true);
  assert.equal(done.remainingTotalSec, 0);

  const extra = getBreathingSnapshot('478', 57, 1);
  assert.equal(extra.completed, false);
  assert.equal(extra.totalCycles, 4);
  assert.equal(extra.cycleIndex, 4);
});

test('getAmbientSoundLabel mengembalikan label konsisten untuk seluruh suara ambient', () => {
  assert.equal(getAmbientSoundLabel('none'), 'Hening');
  assert.equal(getAmbientSoundLabel('rain'), 'Hujan Lembut');
  assert.equal(getAmbientSoundLabel('ocean'), 'Laut Dalam');
  assert.equal(getAmbientSoundLabel('brown'), 'Brown Noise');
});
