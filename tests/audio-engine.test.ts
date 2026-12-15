import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyPace,
  createAmbientSynth,
  createMicMonitor,
  playSoftChime,
  unlockAudioContext,
} from '../src/lib/audio-engine.ts';

test('classifyPace memetakan kecepatan bicara lambat, normal, dan cepat sesuai batas', () => {
  assert.equal(classifyPace(0), 'normal');
  assert.equal(classifyPace(95), 'lambat');
  assert.equal(classifyPace(105), 'normal');
  assert.equal(classifyPace(145), 'normal');
  assert.equal(classifyPace(160), 'cepat');
});

test('utilitas audio-engine aman saat dijalankan di lingkungan SSR tanpa window', async () => {
  await unlockAudioContext();
  await playSoftChime();

  const synth = createAmbientSynth();
  await synth.setSound('rain', 0.5);
  synth.setVolume(0.3);
  synth.stop();
  synth.dispose();

  const mic = createMicMonitor();
  assert.equal(mic.getCurrentEnergy(), 0);
  assert.ok(mic.getWaveform() instanceof Uint8Array);
  const metrics = mic.stop(0);
  assert.equal(metrics.estimatedWpm, 0);
  mic.dispose();
});
