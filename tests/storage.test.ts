import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoStore, DEMO_SCENARIOS } from '../src/lib/demo-data.ts';
import {
  clearAllData,
  clearDemoData,
  computeWeeklySummary,
  deleteSession,
  exportStoreJson,
  getBestRecoveryRecipe,
  loadStore,
  recordRecovery,
  releaseLetGoItem,
  reloadDemoData,
  saveSession,
  STORAGE_KEY,
  toggleMicroStep,
  type StorageLike,
} from '../src/lib/storage.ts';
import type { UnloadSession } from '../src/lib/types.ts';

function makeMemoryStorage(initial?: string): StorageLike {
  const map = new Map<string, string>();
  if (initial !== undefined) map.set(STORAGE_KEY, initial);
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

test('DEMO_SCENARIOS memiliki 3 skenario Bahasa Indonesia lengkap dengan audioMetrics', () => {
  assert.equal(DEMO_SCENARIOS.length, 3);
  for (const s of DEMO_SCENARIOS) {
    assert.ok(s.id.length > 0);
    assert.ok(s.label.length > 0);
    assert.ok(s.transcript.length >= 40);
    assert.ok(s.audioMetrics.durationSec > 0);
    assert.ok(s.audioMetrics.estimatedWpm > 0);
  }
});

test('createDemoStore menghasilkan 7 sesi contoh valid dan 3 catatan pemulihan', () => {
  const demo = createDemoStore(new Date('2026-12-15T14:00:00+07:00'));
  assert.equal(demo.sessions.length, 7);
  assert.equal(demo.sessions.every((s) => s.isDemo === true), true);
  assert.equal(demo.recoveries.length, 3);
  assert.equal(demo.hasUserInteracted, false);
  for (const s of demo.sessions) {
    assert.ok(s.analysis.loadScore >= 0 && s.analysis.loadScore <= 100);
    assert.ok(s.analysis.triggers.length >= 1 && s.analysis.triggers.length <= 4);
    assert.ok(s.analysis.microSteps.length >= 1 && s.analysis.microSteps.length <= 2);
  }
});

test('loadStore aman saat dipanggil tanpa storage (SSR) dan pulih aman dari JSON rusak', () => {
  const ssrStore = loadStore(undefined);
  assert.equal(ssrStore.sessions.length, 7);

  const mem = makeMemoryStorage('{broken-json');
  const recovered = loadStore(mem);
  assert.equal(recovered.sessions.length, 7);
  assert.equal(recovered.sessions.every((s) => s.isDemo === true), true);
});

test('clearAllData menjaga store tetap kosong dan tidak memuat ulang data contoh otomatis', () => {
  const mem = makeMemoryStorage();
  loadStore(mem);
  const cleared = clearAllData(mem);
  assert.equal(cleared.sessions.length, 0);
  assert.equal(cleared.recoveries.length, 0);
  assert.equal(cleared.hasUserInteracted, true);

  const reloaded = loadStore(mem);
  assert.equal(reloaded.sessions.length, 0);
  assert.equal(reloaded.recoveries.length, 0);
});

test('saveSession, toggleMicroStep, releaseLetGoItem, dan deleteSession memutasi state dengan aman', () => {
  const mem = makeMemoryStorage();
  clearAllData(mem);

  const session: UnloadSession = {
    id: 'user-s1',
    createdAt: new Date().toISOString(),
    inputMode: 'text',
    transcript: 'Tugas menumpuk dan kurang tidur.',
    analysis: {
      isCrisis: false,
      loadScore: 76,
      loadTier: 'tinggi',
      emotionLabel: 'Kewalahan',
      summary: 'Tugas menumpuk.',
      triggers: ['#Deadline', '#KurangTidur'],
      inControl: ['Atur batas waktu', 'Minum air'],
      letGo: ['Ekspektasi sempurna', 'Komentar grup'],
      microSteps: [
        { id: 'step-1', text: 'Tutup tab lain', durationLabel: '2 menit', done: false },
        { id: 'step-2', text: 'Istirahat sebentar', durationLabel: '5 menit', done: false },
      ],
      reframe: 'Cukup satu langkah kecil.',
      source: 'local',
    },
    breathingCompleted: false,
    isDemo: false,
  };

  let store = saveSession(session, mem);
  assert.equal(store.sessions.length, 1);

  store = toggleMicroStep('user-s1', 'step-1', mem);
  assert.equal(store.sessions[0].analysis.microSteps[0].done, true);

  store = releaseLetGoItem('user-s1', 0, mem);
  store = releaseLetGoItem('user-s1', 0, mem);
  store = releaseLetGoItem('user-s1', 99, mem);
  assert.deepEqual(store.sessions[0].releasedLetGo, [0]);

  store = deleteSession('user-s1', mem);
  assert.equal(store.sessions.length, 0);
});

test('clearDemoData hanya menghapus data contoh dan reloadDemoData mengembalikan contoh tanpa duplikasi', () => {
  const mem = makeMemoryStorage();
  loadStore(mem);

  const userSession: UnloadSession = {
    id: 'real-1',
    createdAt: new Date().toISOString(),
    inputMode: 'voice',
    transcript: 'Curhat asli pengguna yang harus tetap ada.',
    analysis: {
      isCrisis: false,
      loadScore: 52,
      loadTier: 'sedang',
      emotionLabel: 'Tegang',
      summary: 'Cukup lelah hari ini.',
      triggers: ['#LayarBerlebih'],
      inControl: ['Istirahatkan mata', 'Minum air'],
      letGo: ['Notifikasi luar jam kerja', 'Rasa bersalah'],
      microSteps: [{ id: 'step-1', text: 'Alihkan pandangan 20 detik', durationLabel: '1 menit', done: false }],
      reframe: 'Mata dan pikiran juga butuh jeda.',
      source: 'local',
    },
    breathingCompleted: false,
    isDemo: false,
  };

  saveSession(userSession, mem);
  const afterClearDemo = clearDemoData(mem);
  assert.equal(afterClearDemo.sessions.length, 1);
  assert.equal(afterClearDemo.sessions[0].id, 'real-1');

  const afterReload = reloadDemoData(mem);
  assert.equal(afterReload.sessions.length, 8);
  assert.equal(afterReload.sessions.filter((s) => !s.isDemo).length, 1);
});

test('getBestRecoveryRecipe memeringkat lebih_lega per pemicu dan fallback ke keseluruhan', () => {
  const mem = makeMemoryStorage();
  clearAllData(mem);

  recordRecovery({ triggers: ['#Deadline'], pattern: 'box', sound: 'rain', outcome: 'lebih_lega' }, mem);
  recordRecovery({ triggers: ['#Deadline'], pattern: 'box', sound: 'rain', outcome: 'lebih_lega' }, mem);
  recordRecovery({ triggers: ['#Deadline'], pattern: '478', sound: 'brown', outcome: 'lumayan_tenang' }, mem);
  recordRecovery({ triggers: ['#Deadline'], pattern: '478', sound: 'brown', outcome: 'lumayan_tenang' }, mem);
  recordRecovery({ triggers: ['#Overthinking'], pattern: '478', sound: 'ocean', outcome: 'lebih_lega' }, mem);

  const store = loadStore(mem);

  const byTrigger = getBestRecoveryRecipe(store, '#Deadline');
  assert.equal(byTrigger?.pattern, 'box');
  assert.equal(byTrigger?.sound, 'rain');
  assert.equal(byTrigger?.count, 2);
  assert.equal(byTrigger?.matchedTrigger, '#Deadline');

  const fallbackAll = getBestRecoveryRecipe(store, '#Finansial');
  assert.equal(fallbackAll?.pattern, 'box');
  assert.equal(fallbackAll?.sound, 'rain');
  assert.equal(fallbackAll?.matchedTrigger, undefined);
});

test('recordRecovery menandai sesi terkait selesai bernapas dan menyimpan outcome', () => {
  const mem = makeMemoryStorage();
  const storeBefore = loadStore(mem);
  const targetId = storeBefore.sessions[0].id;

  const after = recordRecovery(
    {
      sessionId: targetId,
      triggers: storeBefore.sessions[0].analysis.triggers,
      pattern: '478',
      sound: 'ocean',
      outcome: 'lebih_lega',
    },
    mem,
  );
  const updated = after.sessions.find((s) => s.id === targetId);
  assert.equal(updated?.breathingCompleted, true);
  assert.equal(updated?.recoveryNote, 'lebih_lega');
});

test('computeWeeklySummary menghasilkan 3 baris ringkas Bahasa Indonesia, copyText, dan ekspor JSON valid', () => {
  const mem = makeMemoryStorage();
  const store = loadStore(mem);
  const summary = computeWeeklySummary(store);

  assert.equal(summary.lines.length, 3);
  assert.ok(summary.lines.every((l) => l.trim().length > 10));
  assert.ok(summary.copyText.includes(summary.topTrigger));
  assert.ok(summary.avgScore > 0 && summary.avgScore <= 100);
  assert.ok(['Pagi', 'Siang', 'Sore', 'Malam'].includes(summary.peakWindow));

  const json = exportStoreJson(store);
  const parsed = JSON.parse(json) as { version: number; sessions: unknown[] };
  assert.equal(parsed.version, 1);
  assert.equal(parsed.sessions.length, 7);

  const emptyStore = clearAllData(mem);
  const emptySummary = computeWeeklySummary(emptyStore);
  assert.equal(emptySummary.avgScore, 0);
  assert.equal(emptySummary.lines.length, 3);
});
