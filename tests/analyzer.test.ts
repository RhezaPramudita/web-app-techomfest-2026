import test from 'node:test';
import assert from 'node:assert/strict';
import { CRISIS_RESOURCES, buildCrisisResult, detectCrisis } from '../src/lib/crisis-guard.ts';
import { analyzeLocally } from '../src/lib/local-analyzer.ts';

test('detectCrisis menangkap sinyal krisis Bahasa Indonesia tanpa salah deteksi idiom biasa', () => {
  assert.equal(detectCrisis('rasanya aku pengen   akhiri hidup aja malam ini'), true);
  assert.equal(detectCrisis('Aku ingin bunuh diri, udah gak kuat'), true);
  assert.equal(detectCrisis('capek banget nugas basis data, bikin mati kutu'), false);
  assert.equal(detectCrisis('pusing deadline numpuk pengen tidur seharian'), false);
});

test('buildCrisisResult mengembalikan payload krisis aman tanpa microSteps dan kontak resmi', () => {
  const res = buildCrisisResult();
  assert.equal(res.isCrisis, true);
  assert.equal(res.microSteps.length, 0);
  assert.equal(res.source, 'local');
  assert.ok(CRISIS_RESOURCES.some((r) => r.contact.includes('119')));
  assert.ok(CRISIS_RESOURCES.some((r) => r.contact.includes('112')));
});

test('analyzeLocally mendeteksi beban tinggi, pengaruh tempo suara, dan prioritas pemulihan >= 75', () => {
  const transcript =
    'Aduh pusing banget tugas deadline besok, panitia minta revisi sekarang, mata perih kemarin cuma tidur 4 jam stres banget.';
  const res = analyzeLocally(transcript, {
    durationSec: 25,
    avgEnergy: 0.72,
    pauseRatio: 0.11,
    estimatedWpm: 162,
    paceLabel: 'cepat',
  });
  assert.equal(res.isCrisis, false);
  assert.equal(res.source, 'local');
  assert.ok(res.loadScore >= 75 && res.loadScore <= 100);
  assert.equal(res.loadTier, 'tinggi');
  assert.ok(res.triggers.includes('#Deadline'));
  assert.ok(res.triggers.includes('#KurangTidur'));
  assert.ok(res.vocalNote && res.vocalNote.includes('162'));
  assert.ok(res.microSteps.length >= 1 && res.microSteps.length <= 2);
  assert.ok(res.inControl.length >= 2 && res.letGo.length >= 2);
});

test('analyzeLocally menjaga teks tenang pada rentang ringan/sedang dengan skema valid', () => {
  const res = analyzeLocally('Hari ini lumayan santai, cuma sedikit mikirin jadwal minggu depan.');
  assert.ok(res.loadScore >= 0 && res.loadScore <= 64);
  assert.ok(res.triggers.length >= 1 && res.triggers.length <= 4);
  assert.ok(res.microSteps.length >= 1 && res.microSteps.length <= 2);
});

test('detectCrisis menangkap sakiti diri, akhiri hidupku, dan frasa krisis singkat (<10 karakter)', () => {
  assert.equal(detectCrisis('rasanya pengen sakiti diri sendiri'), true);
  assert.equal(detectCrisis('pengen akhiri hidupku aja'), true);
  assert.equal(detectCrisis('mau mati'), true);
  assert.equal(detectCrisis('self harm'), true);
});

test('analyzeLocally tetap memicu Crisis Guard saat dipanggil langsung offline', () => {
  const res = analyzeLocally('aku udah gak kuat dan pengen bunuh diri');
  assert.equal(res.isCrisis, true);
  assert.equal(res.microSteps.length, 0);
});

test('analyzeLocally tidak salah deteksi #Finansial atau kata aman dari substring', () => {
  const res = analyzeLocally('Kepala kosong banget, pengalaman hari ini tidak nyaman meski sudah berjuang di ruang kelas.');
  assert.equal(res.triggers.includes('#Finansial'), false);
  assert.ok(res.loadScore >= 28);
});