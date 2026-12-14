export type AttentionMode = 'normal' | 'demo';

export interface AttentionPreset {
  maxMinutes: number;
  maxSwitches: number;
  windowMs: number;
}

export interface AttentionEvaluation {
  recentSwitches: number;
  fragmentationScore: number;
  shouldIntervene: boolean;
  reason?: 'durasi' | 'pindah_tab';
}

export const ATTENTION_PRESETS: Record<AttentionMode, AttentionPreset> = {
  normal: { maxMinutes: 45, maxSwitches: 12, windowMs: 600_000 },
  demo: { maxMinutes: 0.25, maxSwitches: 3, windowMs: 600_000 },
};

export function pruneSwitchTimestamps(
  timestamps: number[],
  now: number,
  windowMs = 600_000,
): number[] {
  return timestamps.filter((ts) => Number.isFinite(ts) && ts <= now && now - ts < windowMs);
}

export function evaluateAttention(input: {
  elapsedSec: number;
  switchTimestamps: number[];
  now: number;
  mode: AttentionMode;
}): AttentionEvaluation {
  const preset = ATTENTION_PRESETS[input.mode];
  const recent = pruneSwitchTimestamps(input.switchTimestamps, input.now, preset.windowMs);
  const safeElapsed = Math.max(0, Number.isFinite(input.elapsedSec) ? input.elapsedSec : 0);
  const maxSeconds = preset.maxMinutes * 60;

  const switchRatio = recent.length / preset.maxSwitches;
  const durationRatio = safeElapsed / maxSeconds;
  const fragmentationScore = Math.round(
    Math.min(100, Math.max(0, Math.max(switchRatio, durationRatio) * 100)),
  );

  const hitSwitches = recent.length >= preset.maxSwitches;
  const hitDuration = safeElapsed >= maxSeconds;
  const shouldIntervene = hitSwitches || hitDuration;
  const reason = hitSwitches ? 'pindah_tab' : hitDuration ? 'durasi' : undefined;

  return {
    recentSwitches: recent.length,
    fragmentationScore,
    shouldIntervene,
    ...(reason ? { reason } : {}),
  };
}