import { createDemoStore } from './demo-data.ts';
import {
  STORE_VERSION,
  TRIGGER_TAXONOMY,
  scoreToTier,
  type AmbientSound,
  type BreathingPattern,
  type RecoveryRecord,
  type RedaStore,
  type TriggerTag,
  type UnloadSession,
} from './types.ts';

export const STORAGE_KEY = 'reda_store_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface BestRecoveryRecipe {
  pattern: BreathingPattern;
  sound: AmbientSound;
  count: number;
  matchedTrigger?: string;
}

export type PeakWindow = 'Pagi' | 'Siang' | 'Sore' | 'Malam';
export type TrendDirection = 'membaik' | 'stabil' | 'meningkat';

export interface WeeklySummary {
  lines: [string, string, string];
  copyText: string;
  avgScore: number;
  trend: TrendDirection;
  peakWindow: PeakWindow;
  topTrigger: string;
  topTriggerCount: number;
  completedSteps: number;
  breathingCount: number;
}

const VALID_TRIGGER_SET = new Set<string>(TRIGGER_TAXONOMY);
const VALID_PATTERNS = new Set<BreathingPattern>(['box', '478']);
const VALID_SOUNDS = new Set<AmbientSound>(['none', 'rain', 'ocean', 'brown']);

function resolveStorage(explicit?: StorageLike): StorageLike | null {
  if (explicit) return explicit;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function writeStore(store: RedaStore, storage: StorageLike | null): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Abaikan kegagalan kuota/izin storage agar aplikasi tetap jalan
  }
}

function isValidSession(raw: unknown): raw is UnloadSession {
  if (!raw || typeof raw !== 'object') return false;
  const s = raw as Record<string, unknown>;
  if (typeof s.id !== 'string' || !s.id) return false;
  if (typeof s.createdAt !== 'string' || Number.isNaN(Date.parse(s.createdAt))) return false;
  if (typeof s.transcript !== 'string') return false;
  if (!s.analysis || typeof s.analysis !== 'object') return false;
  const a = s.analysis as Record<string, unknown>;
  if (typeof a.loadScore !== 'number' || !Number.isFinite(a.loadScore)) return false;
  if (!Array.isArray(a.triggers) || !Array.isArray(a.microSteps)) return false;
  if (!Array.isArray(a.inControl) || !Array.isArray(a.letGo)) return false;
  return true;
}

function sanitizeSession(session: UnloadSession): UnloadSession {
  const clampedScore = Math.round(Math.min(100, Math.max(0, session.analysis.loadScore)));
  const triggers = session.analysis.triggers.filter(
    (t): t is TriggerTag => typeof t === 'string' && VALID_TRIGGER_SET.has(t),
  );
  return {
    ...session,
    breathingCompleted: Boolean(session.breathingCompleted),
    releasedLetGo: Array.isArray(session.releasedLetGo)
      ? session.releasedLetGo.filter(
          (idx) => Number.isInteger(idx) && idx >= 0 && idx < session.analysis.letGo.length,
        )
      : undefined,
    analysis: {
      ...session.analysis,
      loadScore: clampedScore,
      loadTier: scoreToTier(clampedScore),
      triggers: triggers.length > 0 ? triggers : ['#Lainnya'],
      microSteps: session.analysis.microSteps.slice(0, 2).map((step, idx) => ({
        id: step.id || `step-${idx + 1}`,
        text: String(step.text ?? ''),
        durationLabel: String(step.durationLabel ?? '5 menit'),
        done: Boolean(step.done),
      })),
    },
  };
}

function sanitizeRecovery(raw: unknown): RecoveryRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || typeof r.createdAt !== 'string') return null;
  if (!VALID_PATTERNS.has(r.pattern as BreathingPattern)) return null;
  if (!VALID_SOUNDS.has(r.sound as AmbientSound)) return null;
  if (r.outcome !== 'lebih_lega' && r.outcome !== 'lumayan_tenang') return null;
  const triggers = Array.isArray(r.triggers)
    ? r.triggers.filter((t): t is TriggerTag => typeof t === 'string' && VALID_TRIGGER_SET.has(t))
    : [];
  return {
    id: r.id,
    createdAt: r.createdAt,
    ...(typeof r.sessionId === 'string' ? { sessionId: r.sessionId } : {}),
    triggers: triggers.length > 0 ? triggers : ['#Lainnya'],
    pattern: r.pattern as BreathingPattern,
    sound: r.sound as AmbientSound,
    outcome: r.outcome,
  };
}

function parseStoreJson(raw: string): RedaStore | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as Record<string, unknown>;
    if (obj.version !== STORE_VERSION) return null;
    if (!Array.isArray(obj.sessions) || !Array.isArray(obj.recoveries)) return null;
    if (typeof obj.hasUserInteracted !== 'boolean') return null;

    const sessions = obj.sessions.filter(isValidSession).map(sanitizeSession);
    const recoveries = obj.recoveries
      .map(sanitizeRecovery)
      .filter((r): r is RecoveryRecord => r !== null);

    return {
      version: STORE_VERSION,
      sessions,
      recoveries,
      hasUserInteracted: obj.hasUserInteracted,
    };
  } catch {
    return null;
  }
}

export function loadStore(storage?: StorageLike): RedaStore {
  const target = resolveStorage(storage);
  if (!target) {
    return createDemoStore();
  }

  let raw: string | null = null;
  try {
    raw = target.getItem(STORAGE_KEY);
  } catch {
    return createDemoStore();
  }

  if (raw === null) {
    const demo = createDemoStore();
    writeStore(demo, target);
    return demo;
  }

  const parsed = parseStoreJson(raw);
  if (!parsed) {
    const demo = createDemoStore();
    writeStore(demo, target);
    return demo;
  }

  return parsed;
}

export function saveSession(session: UnloadSession, storage?: StorageLike): RedaStore {
  const target = resolveStorage(storage);
  const store = loadStore(target ?? undefined);
  const sanitized = sanitizeSession(session);
  const nextSessions = [
    sanitized,
    ...store.sessions.filter((existing) => existing.id !== sanitized.id),
  ];
  const updated: RedaStore = {
    ...store,
    sessions: nextSessions,
    hasUserInteracted: true,
  };
  writeStore(updated, target);
  return updated;
}

export function toggleMicroStep(
  sessionId: string,
  stepId: string,
  storage?: StorageLike,
): RedaStore {
  const target = resolveStorage(storage);
  const store = loadStore(target ?? undefined);
  const nextSessions = store.sessions.map((session) => {
    if (session.id !== sessionId) return session;
    return {
      ...session,
      analysis: {
        ...session.analysis,
        microSteps: session.analysis.microSteps.map((step) =>
          step.id === stepId ? { ...step, done: !step.done } : step,
        ),
      },
    };
  });
  const updated: RedaStore = {
    ...store,
    sessions: nextSessions,
    hasUserInteracted: true,
  };
  writeStore(updated, target);
  return updated;
}

export function releaseLetGoItem(
  sessionId: string,
  index: number,
  storage?: StorageLike,
): RedaStore {
  const target = resolveStorage(storage);
  const store = loadStore(target ?? undefined);
  const nextSessions = store.sessions.map((session) => {
    if (session.id !== sessionId) return session;
    if (!Number.isInteger(index) || index < 0 || index >= session.analysis.letGo.length) {
      return session;
    }
    const current = session.releasedLetGo ?? [];
    if (current.includes(index)) return session;
    return {
      ...session,
      releasedLetGo: [...current, index],
    };
  });
  const updated: RedaStore = {
    ...store,
    sessions: nextSessions,
    hasUserInteracted: true,
  };
  writeStore(updated, target);
  return updated;
}

export function deleteSession(sessionId: string, storage?: StorageLike): RedaStore {
  const target = resolveStorage(storage);
  const store = loadStore(target ?? undefined);
  const updated: RedaStore = {
    ...store,
    sessions: store.sessions.filter((s) => s.id !== sessionId),
    hasUserInteracted: true,
  };
  writeStore(updated, target);
  return updated;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function recordRecovery(
  record: Omit<RecoveryRecord, 'id' | 'createdAt'>,
  storage?: StorageLike,
): RedaStore {
  const target = resolveStorage(storage);
  const store = loadStore(target ?? undefined);
  const newRecord: RecoveryRecord = {
    id: generateId('rec'),
    createdAt: new Date().toISOString(),
    ...(record.sessionId ? { sessionId: record.sessionId } : {}),
    triggers: record.triggers.length > 0 ? record.triggers : ['#Lainnya'],
    pattern: record.pattern,
    sound: record.sound,
    outcome: record.outcome,
  };

  const nextSessions = record.sessionId
    ? store.sessions.map((s) =>
        s.id === record.sessionId
          ? {
              ...s,
              breathingCompleted: true,
              recoveryNote: record.outcome,
            }
          : s,
      )
    : store.sessions;

  const updated: RedaStore = {
    ...store,
    sessions: nextSessions,
    recoveries: [newRecord, ...store.recoveries],
    hasUserInteracted: true,
  };
  writeStore(updated, target);
  return updated;
}

function pickTopRecipe(records: RecoveryRecord[]): BestRecoveryRecipe | null {
  if (records.length === 0) return null;

  const buckets = new Map<
    string,
    {
      pattern: BreathingPattern;
      sound: AmbientSound;
      weightedScore: number;
      lebihLegaCount: number;
      count: number;
      latestMs: number;
    }
  >();

  for (const rec of records) {
    const key = `${rec.pattern}:${rec.sound}`;
    const existing = buckets.get(key) ?? {
      pattern: rec.pattern,
      sound: rec.sound,
      weightedScore: 0,
      lebihLegaCount: 0,
      count: 0,
      latestMs: 0,
    };
    const isBetter = rec.outcome === 'lebih_lega';
    existing.weightedScore += isBetter ? 3 : 1;
    if (isBetter) existing.lebihLegaCount += 1;
    existing.count += 1;
    const ts = Date.parse(rec.createdAt);
    if (Number.isFinite(ts) && ts > existing.latestMs) {
      existing.latestMs = ts;
    }
    buckets.set(key, existing);
  }

  const ranked = Array.from(buckets.values()).sort((a, b) => {
    if (b.weightedScore !== a.weightedScore) return b.weightedScore - a.weightedScore;
    if (b.lebihLegaCount !== a.lebihLegaCount) return b.lebihLegaCount - a.lebihLegaCount;
    if (b.count !== a.count) return b.count - a.count;
    return b.latestMs - a.latestMs;
  });

  const best = ranked[0];
  return {
    pattern: best.pattern,
    sound: best.sound,
    count: best.count,
  };
}

export function getBestRecoveryRecipe(
  store: RedaStore,
  trigger?: string,
): BestRecoveryRecipe | null {
  if (store.recoveries.length === 0) return null;

  if (trigger) {
    const matched = store.recoveries.filter((r) =>
      r.triggers.includes(trigger as TriggerTag),
    );
    if (matched.length > 0) {
      const winner = pickTopRecipe(matched);
      if (winner) {
        return {
          ...winner,
          matchedTrigger: trigger,
        };
      }
    }
  }

  return pickTopRecipe(store.recoveries);
}

function hourToWindow(hour: number): PeakWindow {
  if (hour >= 5 && hour <= 10) return 'Pagi';
  if (hour >= 11 && hour <= 14) return 'Siang';
  if (hour >= 15 && hour <= 17) return 'Sore';
  return 'Malam';
}

function formatPatternName(pattern: BreathingPattern): string {
  return pattern === 'box' ? 'Box Breathing (4-4-4-4)' : 'Relaksasi 4-7-8';
}

function formatSoundName(sound: AmbientSound): string {
  switch (sound) {
    case 'rain':
      return 'Hujan Lembut';
    case 'ocean':
      return 'Laut Dalam';
    case 'brown':
      return 'Brown Noise';
    default:
      return 'Hening';
  }
}

export function computeWeeklySummary(store: RedaStore): WeeklySummary {
  const nowMs = Date.now();
  const sevenDaysMs = 7.5 * 24 * 60 * 60 * 1000;

  const recentSessions = store.sessions.filter((s) => {
    const ms = Date.parse(s.createdAt);
    return Number.isFinite(ms) && nowMs - ms <= sevenDaysMs;
  });
  const activeSessions = recentSessions.length > 0 ? recentSessions : store.sessions.slice(0, 7);

  if (activeSessions.length === 0) {
    const emptyLines: [string, string, string] = [
      'Belum ada sesi curhat tercatat dalam 7 hari terakhir.',
      'Mulai satu sesi curhat singkat atau latihan napas agar pola beban dan jam rawanmu mulai terbaca.',
      'Saran besok: sisihkan jeda 60 detik di Ruang Reda sebelum lelah menumpuk.',
    ];
    return {
      lines: emptyLines,
      copyText: `Ringkasan Mingguan Reda:\n1. ${emptyLines[0]}\n2. ${emptyLines[1]}\n3. ${emptyLines[2]}`,
      avgScore: 0,
      trend: 'stabil',
      peakWindow: 'Malam',
      topTrigger: '#Lainnya',
      topTriggerCount: 0,
      completedSteps: 0,
      breathingCount: store.recoveries.length,
    };
  }

  const chronological = [...activeSessions].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );

  const avgScore = Math.round(
    chronological.reduce((acc, s) => acc + s.analysis.loadScore, 0) / chronological.length,
  );

  let trend: TrendDirection = 'stabil';
  if (chronological.length >= 2) {
    const mid = Math.floor(chronological.length / 2);
    const firstHalf = chronological.slice(0, mid);
    const secondHalf = chronological.slice(mid);
    const firstAvg =
      firstHalf.reduce((acc, s) => acc + s.analysis.loadScore, 0) / firstHalf.length;
    const secondAvg =
      secondHalf.reduce((acc, s) => acc + s.analysis.loadScore, 0) / secondHalf.length;
    const delta = secondAvg - firstAvg;
    if (delta <= -5) trend = 'membaik';
    else if (delta >= 5) trend = 'meningkat';
  }

  const windowStats: Record<PeakWindow, { sumScore: number; count: number }> = {
    Pagi: { sumScore: 0, count: 0 },
    Siang: { sumScore: 0, count: 0 },
    Sore: { sumScore: 0, count: 0 },
    Malam: { sumScore: 0, count: 0 },
  };
  const triggerCounts = new Map<string, number>();
  let completedSteps = 0;

  for (const s of chronological) {
    const hour = new Date(s.createdAt).getHours();
    const win = hourToWindow(hour);
    windowStats[win].sumScore += s.analysis.loadScore;
    windowStats[win].count += 1;

    for (const tag of s.analysis.triggers) {
      triggerCounts.set(tag, (triggerCounts.get(tag) ?? 0) + 1);
    }

    completedSteps += s.analysis.microSteps.filter((st) => st.done).length;
  }

  const peakWindow = (Object.keys(windowStats) as PeakWindow[]).sort((a, b) => {
    const statA = windowStats[a];
    const statB = windowStats[b];
    if (statB.sumScore !== statA.sumScore) return statB.sumScore - statA.sumScore;
    return statB.count - statA.count;
  })[0];

  const sortedTriggers = Array.from(triggerCounts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    if (a[0] === '#Lainnya') return 1;
    if (b[0] === '#Lainnya') return -1;
    return a[0].localeCompare(b[0]);
  });
  const [topTrigger, topTriggerCount] = sortedTriggers[0] ?? ['#Lainnya', 0];

  const breathingCount = Math.max(
    store.recoveries.length,
    store.sessions.filter((s) => s.breathingCompleted).length,
  );

  const trendPhrase =
    trend === 'membaik'
      ? 'mulai menurun membaik'
      : trend === 'meningkat'
        ? 'cenderung meningkat'
        : 'relatif stabil';

  const bestRecipe = getBestRecoveryRecipe(store, topTrigger);
  const advicePhrase = bestRecipe
    ? `jadwalkan jeda 60 detik memakai ${formatPatternName(bestRecipe.pattern)} + ${formatSoundName(bestRecipe.sound)} sebelum waktu ${peakWindow.toLowerCase()} besok.`
    : `pasang batas layar 15 menit lebih awal sebelum waktu ${peakWindow.toLowerCase()} agar beban tidak menumpuk.`;

  const line1 = `Rata-rata beban 7 hari terakhir ${avgScore}/100 (${trendPhrase}), dengan pemicu tersering ${topTrigger} (${topTriggerCount}x).`;
  const line2 = `Tekanan paling sering memuncak pada waktu ${peakWindow} dengan ${completedSteps} langkah mikro dan ${breathingCount} sesi napas selesai.`;
  const line3 = `Target ringan berikutnya: ${advicePhrase}`;

  const lines: [string, string, string] = [line1, line2, line3];
  const copyText = `Ringkasan Mingguan Reda:\n1. ${line1}\n2. ${line2}\n3. ${line3}`;

  return {
    lines,
    copyText,
    avgScore,
    trend,
    peakWindow,
    topTrigger,
    topTriggerCount,
    completedSteps,
    breathingCount,
  };
}

export function exportStoreJson(store: RedaStore): string {
  return JSON.stringify(store, null, 2);
}

export function clearDemoData(storage?: StorageLike): RedaStore {
  const target = resolveStorage(storage);
  const store = loadStore(target ?? undefined);
  const updated: RedaStore = {
    version: STORE_VERSION,
    sessions: store.sessions.filter((s) => !s.isDemo),
    recoveries: store.recoveries.filter((r) => !r.id.startsWith('demo-')),
    hasUserInteracted: true,
  };
  writeStore(updated, target);
  return updated;
}

export function clearAllData(storage?: StorageLike): RedaStore {
  const target = resolveStorage(storage);
  const empty: RedaStore = {
    version: STORE_VERSION,
    sessions: [],
    recoveries: [],
    hasUserInteracted: true,
  };
  writeStore(empty, target);
  return empty;
}

export function reloadDemoData(storage?: StorageLike): RedaStore {
  const target = resolveStorage(storage);
  const store = loadStore(target ?? undefined);
  const demo = createDemoStore();
  const realSessions = store.sessions.filter((s) => !s.isDemo);
  const realRecoveries = store.recoveries.filter((r) => !r.id.startsWith('demo-'));

  const mergedSessions = [...realSessions, ...demo.sessions].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  const mergedRecoveries = [...realRecoveries, ...demo.recoveries].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );

  const updated: RedaStore = {
    version: STORE_VERSION,
    sessions: mergedSessions,
    recoveries: mergedRecoveries,
    hasUserInteracted: true,
  };
  writeStore(updated, target);
  return updated;
}
