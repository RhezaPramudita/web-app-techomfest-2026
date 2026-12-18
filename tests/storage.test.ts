import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAllData,
  computeWeeklySummary,
  deleteSession,
  exportStoreJson,
  getBestRecoveryRecipe,
  loadStore,
  recordRecovery,
  releaseLetGoItem,
  saveSession,
  STORAGE_KEY,
  toggleMicroStep,
  type StorageLike,
} from '../src/lib/storage.ts';
import type { TriggerTag, UnloadSession } from '../src/lib/types.ts';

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

function makeSession(
  id: string,
  loadScore = 76,
  triggers: TriggerTag[] = ['#Deadline', '#KurangTidur'],
): UnloadSession {
  return {
    id,
    createdAt: new Date().toISOString(),
    inputMode: 'text',
    transcript: 'Tugas menumpuk dan kurang tidur.',
    analysis: {
      isCrisis: false,
      loadScore,
      loadTier: loadScore <= 34 ? 'ringan' : loadScore <= 64 ? 'sedang' : 'tinggi',
      emotionLabel: 'Kewalahan',
      summary: 'Tugas menumpuk.',
      triggers,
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
  };
}

test('loadStore aman saat dipanggil tanpa storage (SSR) dan pulih ke store kosong dari JSON rusak', () => {
  const ssrStore = loadStore(undefined);
  assert.equal(ssrStore.sessions.length, 0);
  assert.equal(ssrStore.recoveries.length, 0);

  const mem = makeMemoryStorage('{broken-json');
  const recovered = loadStore(mem);
  assert.equal(recovered.sessions.length, 0);
  assert.equal(recovered.recoveries.length, 0);
});

test('saveSession, toggleMicroStep, releaseLetGoItem, deleteSession, dan clearAllData bekerja aman', () => {
  const mem = makeMemoryStorage();
  let store = saveSession(makeSession('user-s1'), mem);
  assert.equal(store.sessions.length, 1);

  store = toggleMicroStep('user-s1', 'step-1', mem);
  assert.equal(store.sessions[0].analysis.microSteps[0].done, true);

  store = releaseLetGoItem('user-s1', 0, mem);
  store = releaseLetGoItem('user-s1', 0, mem);
  store = releaseLetGoItem('user-s1', 99, mem);
  assert.deepEqual(store.sessions[0].releasedLetGo, [0]);

  store = deleteSession('user-s1', mem);
  assert.equal(store.sessions.length, 0);

  saveSession(makeSession('user-s2'), mem);
  const cleared = clearAllData(mem);
  assert.equal(cleared.sessions.length, 0);
  assert.equal(cleared.recoveries.length, 0);
  assert.equal(cleared.hasUserInteracted, true);
});

test('getBestRecoveryRecipe memeringkat lebih_lega per pemicu dan fallback ke keseluruhan', () => {
  const mem = makeMemoryStorage();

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
  saveSession(makeSession('user-s1'), mem);

  const after = recordRecovery(
    {
      sessionId: 'user-s1',
      triggers: ['#Deadline'],
      pattern: '478',
      sound: 'ocean',
      outcome: 'lebih_lega',
    },
    mem,
  );
  const updated = after.sessions.find((s) => s.id === 'user-s1');
  assert.equal(updated?.breathingCompleted, true);
  assert.equal(updated?.recoveryNote, 'lebih_lega');
});

test('computeWeeklySummary menghasilkan 3 baris ringkas Bahasa Indonesia, copyText, dan ekspor JSON valid', () => {
  const mem = makeMemoryStorage();
  const emptySummary = computeWeeklySummary(loadStore(mem));
  assert.equal(emptySummary.avgScore, 0);
  assert.equal(emptySummary.lines.length, 3);

  saveSession(makeSession('s-1', 78, ['#Deadline', '#KurangTidur']), mem);
  saveSession(makeSession('s-2', 52, ['#Deadline']), mem);
  const store = loadStore(mem);
  const summary = computeWeeklySummary(store);

  assert.equal(summary.lines.length, 3);
  assert.ok(summary.lines.every((l) => l.trim().length > 10));
  assert.ok(summary.copyText.includes('#Deadline'));
  assert.equal(summary.avgScore, 65);
  assert.ok(['Pagi', 'Siang', 'Sore', 'Malam'].includes(summary.peakWindow));

  const json = exportStoreJson(store);
  const parsed = JSON.parse(json) as { version: number; sessions: unknown[] };
  assert.equal(parsed.version, 1);
  assert.equal(parsed.sessions.length, 2);
});
