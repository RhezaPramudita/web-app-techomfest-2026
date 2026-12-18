import type { AmbientSound, BreathingPattern } from './types.ts';

export interface BreathingPhaseDef {
  key: 'inhale' | 'hold1' | 'exhale' | 'hold2';
  label: string;
  hint: string;
  seconds: number;
}

export interface BreathingPatternConfig {
  id: BreathingPattern;
  name: string;
  badgeLabel: string;
  description: string;
  cycles: number;
  phases: readonly BreathingPhaseDef[];
  cycleDurationSec: number;
  totalDurationSec: number;
}

export interface BreathingSnapshot {
  cycleIndex: number;
  totalCycles: number;
  phase: BreathingPhaseDef;
  phaseRemainingSec: number;
  phaseProgress: number;
  breathScale: number;
  overallProgress: number;
  remainingTotalSec: number;
  completed: boolean;
}

export const BREATHING_PATTERNS: Record<BreathingPattern, BreathingPatternConfig> = {
  box: {
    id: 'box',
    name: 'Box Breathing (4-4-4-4)',
    badgeLabel: '4 siklus · 64 detik',
    description: 'Menyeimbangkan sistem saraf saat pikiran terasa penuh atau terburu-buru.',
    cycles: 4,
    phases: [
      { key: 'inhale', label: 'Tarik napas', hint: 'Isi paru-paru perlahan lewat hidung', seconds: 4 },
      { key: 'hold1', label: 'Tahan', hint: 'Rasakan bahu tetap rileks', seconds: 4 },
      { key: 'exhale', label: 'Hembuskan', hint: 'Lepaskan perlahan lewat mulut', seconds: 4 },
      { key: 'hold2', label: 'Tahan', hint: 'Diam sejenak sebelum siklus baru', seconds: 4 },
    ],
    cycleDurationSec: 16,
    totalDurationSec: 64,
  },
  '478': {
    id: '478',
    name: 'Relaksasi 4-7-8',
    badgeLabel: '3 siklus · 57 detik',
    description: 'Memperlambat detak jantung untuk meredakan cemas dan membantu istirahat malam.',
    cycles: 3,
    phases: [
      { key: 'inhale', label: 'Tarik napas', hint: 'Tarik pelan dan dalam selama 4 detik', seconds: 4 },
      { key: 'hold1', label: 'Tahan', hint: 'Tahan lembut tanpa menegangkan leher', seconds: 7 },
      { key: 'exhale', label: 'Hembuskan', hint: 'Hembuskan panjang dan tuntas selama 8 detik', seconds: 8 },
    ],
    cycleDurationSec: 19,
    totalDurationSec: 57,
  },
};

export const AMBIENT_SOUNDS: ReadonlyArray<{
  id: AmbientSound;
  label: string;
  subtitle: string;
}> = [
  { id: 'none', label: 'Hening', subtitle: 'Tanpa suara latar' },
  { id: 'rain', label: 'Hujan Lembut', subtitle: 'Pink noise terfilter' },
  { id: 'ocean', label: 'Laut Dalam', subtitle: 'Ombak LFO lambat' },
  { id: 'brown', label: 'Brown Noise', subtitle: 'Dengung hangat rendah' },
];

export function getAmbientSoundLabel(sound: AmbientSound): string {
  return AMBIENT_SOUNDS.find((item) => item.id === sound)?.label ?? 'Hening';
}

export function getBreathingSnapshot(
  pattern: BreathingPattern,
  elapsedSec: number,
  extraCycles = 0,
): BreathingSnapshot {
  const cfg = BREATHING_PATTERNS[pattern];
  const totalCycles = cfg.cycles + Math.max(0, Math.floor(extraCycles));
  const totalDurationSec = totalCycles * cfg.cycleDurationSec;
  const clampedElapsed = Math.min(totalDurationSec, Math.max(0, elapsedSec));

  if (clampedElapsed >= totalDurationSec) {
    const lastPhase = cfg.phases[cfg.phases.length - 1];
    return {
      cycleIndex: totalCycles,
      totalCycles,
      phase: lastPhase,
      phaseRemainingSec: 0,
      phaseProgress: 1,
      breathScale: 0.58,
      overallProgress: 1,
      remainingTotalSec: 0,
      completed: true,
    };
  }

  const cycleIndex = Math.min(totalCycles, Math.floor(clampedElapsed / cfg.cycleDurationSec) + 1);
  let cycleOffset = clampedElapsed % cfg.cycleDurationSec;

  let activePhase = cfg.phases[0];
  for (const phase of cfg.phases) {
    if (cycleOffset < phase.seconds) {
      activePhase = phase;
      break;
    }
    cycleOffset -= phase.seconds;
  }

  const phaseProgress = Math.min(1, Math.max(0, cycleOffset / activePhase.seconds));
  const phaseRemainingSec = Math.max(1, Math.ceil(activePhase.seconds - cycleOffset));

  // Kurva sinus halus untuk ekspansi/kontraksi orb napas
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * phaseProgress);
  let breathScale = 0.58;
  if (activePhase.key === 'inhale') {
    breathScale = 0.58 + eased * 0.42;
  } else if (activePhase.key === 'hold1') {
    breathScale = 1.0;
  } else if (activePhase.key === 'exhale') {
    breathScale = 1.0 - eased * 0.42;
  } else {
    breathScale = 0.58;
  }

  return {
    cycleIndex,
    totalCycles,
    phase: activePhase,
    phaseRemainingSec,
    phaseProgress,
    breathScale,
    overallProgress: clampedElapsed / totalDurationSec,
    remainingTotalSec: Math.max(0, Math.ceil(totalDurationSec - clampedElapsed)),
    completed: false,
  };
}
