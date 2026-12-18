import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRateLimit } from '../src/lib/rate-limit.ts';
import { analyzeTranscriptHybrid } from '../src/lib/hybrid-analyzer.ts';

test('checkRateLimit mengizinkan sampai maxRequests dalam jendela waktu dan memblokir kelebihan', () => {
  const key = 'test-ip-1';
  assert.equal(checkRateLimit(key, 2, 60_000, 1000), true);
  assert.equal(checkRateLimit(key, 2, 60_000, 2000), true);
  assert.equal(checkRateLimit(key, 2, 60_000, 3000), false);
  assert.equal(checkRateLimit(key, 2, 60_000, 62_000), true);
});

test('checkRateLimit tetap stabil dan tidak meluap saat menerima ribuan IP unik dalam satu jendela', () => {
  const now = 500_000;
  for (let i = 0; i < 2200; i += 1) {
    assert.equal(checkRateLimit(`flood-ip-${i}`, 2, 60_000, now), true);
  }
  assert.equal(checkRateLimit('flood-ip-2199', 2, 60_000, now + 100), true);
  assert.equal(checkRateLimit('flood-ip-2199', 2, 60_000, now + 200), false);
});

test('transkrip krisis langsung berhenti lokal tanpa memanggil fetch Gemini', async () => {
  let called = false;
  const res = await analyzeTranscriptHybrid(
    { transcript: 'aku capek banget dan ingin mengakhiri hidup malam ini' },
    {
      apiKey: 'fake-key',
      fetchImpl: async () => {
        called = true;
        throw new Error('tidak boleh dipanggil');
      },
    },
  );
  assert.equal(called, false);
  assert.equal(res.isCrisis, true);
  assert.equal(res.source, 'local');
});

test('apiKey kosong, error upstream, atau JSON rusak otomatis fallback ke analisis lokal', async () => {
  const noKey = await analyzeTranscriptHybrid(
    { transcript: 'Tugas numpuk dan kurang tidur bikin kepala penuh banget.' },
    { apiKey: '' },
  );
  assert.equal(noKey.source, 'local');

  const upstreamErr = await analyzeTranscriptHybrid(
    { transcript: 'Tugas numpuk dan kurang tidur bikin kepala penuh banget.' },
    {
      apiKey: 'fake-key',
      fetchImpl: async () => new Response('rate limited', { status: 429 }),
    },
  );
  assert.equal(upstreamErr.source, 'local');

  const badJson = await analyzeTranscriptHybrid(
    { transcript: 'Tugas numpuk dan kurang tidur bikin kepala penuh banget.' },
    {
      apiKey: 'fake-key',
      fetchImpl: async () =>
        new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{rusak' }] } }] }), {
          status: 200,
        }),
    },
  );
  assert.equal(badJson.source, 'local');
});

test('JSON Gemini valid menghasilkan output AI yang ternormalisasi', async () => {
  const mockBody = {
    candidates: [
      {
        content: {
          parts: [
            {
              text: JSON.stringify({
                loadScore: 76,
                emotionLabel: 'Kewalahan',
                summary: 'Beban tugas dan kurang tidur menumpuk.',
                triggers: ['#Deadline', '#KurangTidur'],
                inControl: ['Kirim batas waktu revisi', 'Tidur lebih awal'],
                letGo: ['Keramaian grup malam ini', 'Ekspektasi sempurna'],
                microSteps: [{ text: 'Kirim pesan batas waktu', durationLabel: '2 menit' }],
                reframe: 'Istirahat malam ini menjaga fokusmu besok.',
              }),
            },
          ],
        },
      },
    ],
  };

  const res = await analyzeTranscriptHybrid(
    { transcript: 'Tugas numpuk dan kurang tidur bikin kepala penuh banget.' },
    {
      apiKey: 'fake-key',
      fetchImpl: async () => new Response(JSON.stringify(mockBody), { status: 200 }),
    },
  );
  assert.equal(res.source, 'ai');
  assert.equal(res.loadScore, 76);
  assert.equal(res.loadTier, 'tinggi');
});

test('analyzeTranscriptHybrid mengabaikan thought part dan pagar markdown json dari Gemini', async () => {
  const mockBody = {
    candidates: [{
      content: {
        parts: [
          { thought: true, text: 'internal reasoning' },
          { text: '```json\n{"loadScore":60,"emotionLabel":"Lelah","summary":"Butuh jeda.","triggers":["#Deadline"],"inControl":["A","B"],"letGo":["C","D"],"microSteps":[{"text":"Minum air","durationLabel":"2 menit"}],"reframe":"Tenang."}\n```' },
        ],
      },
    }],
  };
  const res = await analyzeTranscriptHybrid(
    { transcript: 'Tugas cukup banyak hari ini tapi masih bisa diatur pelan.' },
    { apiKey: 'fake-key', fetchImpl: async () => new Response(JSON.stringify(mockBody), { status: 200 }) },
  );
  assert.equal(res.source, 'ai');
  assert.equal(res.loadScore, 60);
});