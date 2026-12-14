import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAnalysisResult, parseBreathingParams, scoreToTier } from '../src/lib/types.ts';

test('scoreToTier memetakan batas 0-34 ringan, 35-64 sedang, 65-100 tinggi', () => {
  assert.equal(scoreToTier(0), 'ringan');
  assert.equal(scoreToTier(34), 'ringan');
  assert.equal(scoreToTier(35), 'sedang');
  assert.equal(scoreToTier(64), 'sedang');
  assert.equal(scoreToTier(65), 'tinggi');
  assert.equal(scoreToTier(100), 'tinggi');
});

test('normalizeAnalysisResult mengunci skor, membatasi microSteps maks 2, dan menyaring pemicu', () => {
  const res = normalizeAnalysisResult(
    {
      loadScore: 145,
      emotionLabel: 'Kewalahan',
      summary: 'Beban menumpuk malam ini.',
      triggers: ['#Deadline', '#UnknownTag', '#KurangTidur'],
      inControl: ['A', 'B', 'C', 'D'],
      letGo: ['X', 'Y', 'Z', 'W'],
      microSteps: [
        { text: 'Langkah 1', durationLabel: '2 menit' },
        { text: 'Langkah 2', durationLabel: '5 menit' },
        { text: 'Langkah 3', durationLabel: '10 menit' },
      ],
      reframe: 'Pelan-pelan cukup.',
    },
    'ai',
    'Tempo bicara cepat (~158 kata/menit)',
  );
  assert.ok(res);
  assert.equal(res.isCrisis, false);
  assert.equal(res.loadScore, 100);
  assert.equal(res.loadTier, 'tinggi');
  assert.equal(res.source, 'ai');
  assert.equal(res.vocalNote, 'Tempo bicara cepat (~158 kata/menit)');
  assert.equal(res.microSteps.length, 2);
  assert.equal(res.microSteps[0].done, false);
  assert.ok(res.microSteps[0].id.length > 0);
  assert.equal(res.inControl.length, 3);
  assert.equal(res.letGo.length, 3);
  assert.deepEqual(res.triggers, ['#Deadline', '#KurangTidur']);
});

test('normalizeAnalysisResult mengembalikan null pada payload rusak atau kurang lengkap', () => {
  assert.equal(normalizeAnalysisResult(null, 'ai'), null);
  assert.equal(normalizeAnalysisResult({ loadScore: 'bad' }, 'ai'), null);
  assert.equal(normalizeAnalysisResult({ loadScore: 50, emotionLabel: '', summary: 'x' }, 'ai'), null);
});

test('normalizeAnalysisResult memberi default #Lainnya jika semua pemicu tidak valid', () => {
  const res = normalizeAnalysisResult(
    {
      loadScore: -12,
      emotionLabel: 'Tenang',
      summary: 'Masih terkendali.',
      triggers: ['#Acak'],
      inControl: ['Atur napas', 'Fokus satu hal'],
      letGo: ['Hal di luar kendali', 'Komentar orang lain'],
      microSteps: [{ text: 'Minum air', durationLabel: '1 menit' }],
      reframe: 'Semua cukup pelan-pelan.',
    },
    'local',
  );
  assert.ok(res);
  assert.equal(res.loadScore, 0);
  assert.equal(res.loadTier, 'ringan');
  assert.deepEqual(res.triggers, ['#Lainnya']);
});

test('parseBreathingParams menyaring parameter tidak valid dan menerapkan default autostart', () => {
  const fallback = parseBreathingParams({ pattern: 'weird', sound: 'loud', autostart: '1', session: 's1' });
  assert.deepEqual(fallback, { pattern: 'box', sound: 'rain', autostart: true, sessionId: 's1' });

  const withPref = parseBreathingParams(
    { pattern: null, sound: null, autostart: '1' },
    { pattern: '478', sound: 'ocean' },
  );
  assert.deepEqual(withPref, { pattern: '478', sound: 'ocean', autostart: true, sessionId: undefined });

  const manual = parseBreathingParams({});
  assert.deepEqual(manual, { pattern: 'box', sound: 'none', autostart: false, sessionId: undefined });
});

test('normalizeAnalysisResult menolak payload non-krisis dengan microSteps kosong', () => {
  const res = normalizeAnalysisResult({
    loadScore: 50, emotionLabel: 'Tegang', summary: 'Cukup lelah.',
    triggers: ['#Deadline'], inControl: ['A'], letGo: ['B'],
    microSteps: [], reframe: 'Pelan-pelan.',
  }, 'ai');
  assert.equal(res, null);
});