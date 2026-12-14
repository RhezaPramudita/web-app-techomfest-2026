export const STORE_VERSION = 1;

export const TRIGGER_TAXONOMY = [
  '#Deadline',
  '#KurangTidur',
  '#Organisasi',
  '#Overthinking',
  '#LayarBerlebih',
  '#TekananSosial',
  '#Finansial',
  '#Lainnya',
] as const;

export type TriggerTag = (typeof TRIGGER_TAXONOMY)[number];
export type LoadTier = 'ringan' | 'sedang' | 'tinggi';
export type BreathingPattern = 'box' | '478';
export type AmbientSound = 'none' | 'rain' | 'ocean' | 'brown';

export interface AudioMetrics {
  durationSec: number;
  avgEnergy: number;
  pauseRatio: number;
  estimatedWpm: number;
  paceLabel: 'lambat' | 'normal' | 'cepat';
}

export interface MicroStep {
  id: string;
  text: string;
  durationLabel: string;
  done: boolean;
}

export interface AnalysisResult {
  isCrisis: boolean;
  loadScore: number;
  loadTier: LoadTier;
  emotionLabel: string;
  summary: string;
  triggers: TriggerTag[];
  vocalNote?: string;
  inControl: string[];
  letGo: string[];
  microSteps: MicroStep[];
  reframe: string;
  source: 'ai' | 'local';
}

export interface RecoveryRecord {
  id: string;
  createdAt: string;
  sessionId?: string;
  triggers: TriggerTag[];
  pattern: BreathingPattern;
  sound: AmbientSound;
  outcome: 'lebih_lega' | 'lumayan_tenang';
}

export interface UnloadSession {
  id: string;
  createdAt: string;
  inputMode: 'voice' | 'text' | 'demo';
  transcript: string;
  audioMetrics?: AudioMetrics;
  analysis: AnalysisResult;
  breathingCompleted: boolean;
  recoveryNote?: 'lebih_lega' | 'lumayan_tenang';
  releasedLetGo?: number[];
  isDemo?: boolean;
}

export interface RedaStore {
  version: number;
  sessions: UnloadSession[];
  recoveries: RecoveryRecord[];
  hasUserInteracted: boolean;
}

export interface BreathingQueryConfig {
  pattern: BreathingPattern;
  sound: AmbientSound;
  autostart: boolean;
  sessionId?: string;
}

const TRIGGER_SET = new Set<string>(TRIGGER_TAXONOMY);
const VALID_PATTERNS = new Set<BreathingPattern>(['box', '478']);
const VALID_SOUNDS = new Set<AmbientSound>(['none', 'rain', 'ocean', 'brown']);

export function scoreToTier(score: number): LoadTier {
  if (score <= 34) return 'ringan';
  if (score <= 64) return 'sedang';
  return 'tinggi';
}

function cleanStringList(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .slice(0, max);
}

export function normalizeAnalysisResult(
  raw: unknown,
  source: 'ai' | 'local',
  vocalNote?: string,
): AnalysisResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (typeof obj.loadScore !== 'number' || !Number.isFinite(obj.loadScore)) return null;
  const emotionLabel = typeof obj.emotionLabel === 'string' ? obj.emotionLabel.trim() : '';
  const summary = typeof obj.summary === 'string' ? obj.summary.trim() : '';
  const reframe = typeof obj.reframe === 'string' ? obj.reframe.trim() : '';
  if (!emotionLabel || !summary || !reframe) return null;

  const inControl = cleanStringList(obj.inControl, 3);
  const letGo = cleanStringList(obj.letGo, 3);
  if (inControl.length === 0 || letGo.length === 0) return null;

  const loadScore = Math.round(Math.min(100, Math.max(0, obj.loadScore)));

  const rawTriggers = Array.isArray(obj.triggers) ? obj.triggers : [];
  const triggers = Array.from(
    new Set(
      rawTriggers.filter(
        (t): t is TriggerTag => typeof t === 'string' && TRIGGER_SET.has(t),
      ),
    ),
  ).slice(0, 4);
  if (triggers.length === 0) triggers.push('#Lainnya');

  const rawSteps = Array.isArray(obj.microSteps) ? obj.microSteps : [];
  const microSteps: MicroStep[] = rawSteps
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s) => ({
      text: typeof s.text === 'string' ? s.text.trim() : '',
      durationLabel: typeof s.durationLabel === 'string' ? s.durationLabel.trim() : '',
    }))
    .filter((s) => s.text.length > 0)
    .slice(0, 2)
    .map((s, i) => ({
      id: `step-${i + 1}`,
      text: s.text,
      durationLabel: s.durationLabel || '5 menit',
      done: false,
    }));

  if (microSteps.length === 0) return null;

  return {
    isCrisis: false,
    loadScore,
    loadTier: scoreToTier(loadScore),
    emotionLabel,
    summary,
    triggers,
    ...(vocalNote ? { vocalNote } : {}),
    inControl,
    letGo,
    microSteps,
    reframe,
    source,
  };
}

export function parseBreathingParams(
  params: {
    pattern?: string | null;
    sound?: string | null;
    autostart?: string | null;
    session?: string | null;
  },
  preferred?: { pattern: BreathingPattern; sound: AmbientSound },
): BreathingQueryConfig {
  const autostart = params.autostart === '1';

  const pattern: BreathingPattern =
    params.pattern && VALID_PATTERNS.has(params.pattern as BreathingPattern)
      ? (params.pattern as BreathingPattern)
      : (preferred?.pattern ?? 'box');

  const sound: AmbientSound =
    params.sound && VALID_SOUNDS.has(params.sound as AmbientSound)
      ? (params.sound as AmbientSound)
      : (preferred?.sound ?? (autostart ? 'rain' : 'none'));

  const sessionId = params.session?.trim() || undefined;

  return { pattern, sound, autostart, sessionId };
}