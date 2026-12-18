export interface AttentionLimits {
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

export const ATTENTION_LIMITS: AttentionLimits = {
  maxMinutes: 45,
  maxSwitches: 12,
  windowMs: 600_000,
};

export function sanitizeAttentionLimits(
  partial?: Partial<AttentionLimits>,
): AttentionLimits {
  const rawMin = partial?.maxMinutes;
  const rawSw = partial?.maxSwitches;
  const rawWin = partial?.windowMs;

  const maxMinutes =
    typeof rawMin === 'number' && Number.isFinite(rawMin)
      ? Math.round(Math.min(180, Math.max(1, rawMin)))
      : ATTENTION_LIMITS.maxMinutes;

  const maxSwitches =
    typeof rawSw === 'number' && Number.isFinite(rawSw)
      ? Math.round(Math.min(60, Math.max(1, rawSw)))
      : ATTENTION_LIMITS.maxSwitches;

  const windowMs =
    typeof rawWin === 'number' && Number.isFinite(rawWin) && rawWin >= 60_000
      ? Math.round(rawWin)
      : ATTENTION_LIMITS.windowMs;

  return { maxMinutes, maxSwitches, windowMs };
}

export function pruneSwitchTimestamps(
  timestamps: number[],
  now: number,
  windowMs = ATTENTION_LIMITS.windowMs,
): number[] {
  return timestamps.filter((ts) => Number.isFinite(ts) && ts <= now && now - ts < windowMs);
}

export function evaluateAttention(input: {
  elapsedSec: number;
  switchTimestamps: number[];
  now: number;
  limits?: Partial<AttentionLimits>;
}): AttentionEvaluation {
  const limits = sanitizeAttentionLimits(input.limits);
  const recent = pruneSwitchTimestamps(input.switchTimestamps, input.now, limits.windowMs);
  const safeElapsed = Math.max(0, Number.isFinite(input.elapsedSec) ? input.elapsedSec : 0);
  const maxSeconds = limits.maxMinutes * 60;

  const switchRatio = recent.length / limits.maxSwitches;
  const durationRatio = safeElapsed / maxSeconds;
  const fragmentationScore = Math.round(
    Math.min(100, Math.max(0, Math.max(switchRatio, durationRatio) * 100)),
  );

  const hitSwitches = recent.length >= limits.maxSwitches;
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
