import type { AmbientSound, AudioMetrics } from './types.ts';

export type PaceLabel = AudioMetrics['paceLabel'];

export interface MicMonitor {
  start(): Promise<void>;
  getWaveform(): Uint8Array;
  getCurrentEnergy(): number;
  stop(wordCount: number): AudioMetrics;
  dispose(): void;
}

export interface AmbientSynth {
  setSound(sound: AmbientSound, volume?: number): Promise<void>;
  setVolume(volume: number): void;
  stop(): void;
  dispose(): void;
}

type AudioContextCtor = new () => AudioContext;

let sharedAudioContext: AudioContext | null = null;

function getAudioContextConstructor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function getOrCreateSharedContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;
  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new Ctor();
  }
  return sharedAudioContext;
}

export function getAudioContextState(): 'running' | 'suspended' | 'unavailable' {
  if (typeof window === 'undefined') return 'unavailable';
  if (!sharedAudioContext) {
    return getAudioContextConstructor() ? 'suspended' : 'unavailable';
  }
  if (sharedAudioContext.state === 'running') return 'running';
  if (sharedAudioContext.state === 'suspended') return 'suspended';
  return 'unavailable';
}

export async function unlockAudioContext(): Promise<void> {
  const ctx = getOrCreateSharedContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    // Memutar 1 sampel hening agar browser menganggap AudioContext aktif setelah gestur klik
    const buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start(0);
    src.stop(ctx.currentTime + 0.001);
  } catch {
    // Abaikan jika browser masih membatasi audio
  }
}

export async function playSoftChime(): Promise<void> {
  const ctx = getOrCreateSharedContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.12, now + 0.03);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);
    master.connect(ctx.destination);

    const oscFundamental = ctx.createOscillator();
    oscFundamental.type = 'sine';
    oscFundamental.frequency.setValueAtTime(528, now);

    const oscHarmonic = ctx.createOscillator();
    oscHarmonic.type = 'sine';
    oscHarmonic.frequency.setValueAtTime(792, now);

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.35, now);

    oscFundamental.connect(master);
    oscHarmonic.connect(harmonicGain);
    harmonicGain.connect(master);

    oscFundamental.start(now);
    oscHarmonic.start(now);
    oscFundamental.stop(now + 1.7);
    oscHarmonic.stop(now + 1.7);

    oscFundamental.onended = () => {
      oscFundamental.disconnect();
      oscHarmonic.disconnect();
      harmonicGain.disconnect();
      master.disconnect();
    };
  } catch {
    // Lonceng bersifat opsional; jangan ganggu alur fokus bila autoplay diblokir
  }
}

export function classifyPace(wpm: number): PaceLabel {
  if (wpm <= 0) return 'normal';
  if (wpm < 105) return 'lambat';
  if (wpm <= 145) return 'normal';
  return 'cepat';
}

export function createMicMonitor(): MicMonitor {
  let ctx: AudioContext | null = null;
  let stream: MediaStream | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let analyser: AnalyserNode | null = null;
  let sampleTimer: ReturnType<typeof setInterval> | null = null;
  let timeDomainBuffer = new Uint8Array(128);

  let startedAt = 0;
  let currentEnergy = 0;
  let totalSamples = 0;
  let silentSamples = 0;
  let energySum = 0;
  let active = false;

  const stopResources = () => {
    if (sampleTimer !== null) {
      clearInterval(sampleTimer);
      sampleTimer = null;
    }
    if (source) {
      try {
        source.disconnect();
      } catch {
        // abaikan
      }
      source = null;
    }
    if (analyser) {
      try {
        analyser.disconnect();
      } catch {
        // abaikan
      }
      analyser = null;
    }
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // abaikan
        }
      }
      stream = null;
    }
    if (ctx && ctx.state !== 'closed') {
      ctx.close().catch(() => {});
    }
    ctx = null;
    active = false;
  };

  return {
    async start(): Promise<void> {
      const Ctor = getAudioContextConstructor();
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function' ||
        !Ctor
      ) {
        throw new Error('Browser tidak mendukung akses mikrofon.');
      }

      stopResources();

      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      ctx = new Ctor();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      source = ctx.createMediaStreamSource(stream);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);

      timeDomainBuffer = new Uint8Array(analyser.frequencyBinCount);
      startedAt = Date.now();
      currentEnergy = 0;
      totalSamples = 0;
      silentSamples = 0;
      energySum = 0;
      active = true;

      sampleTimer = setInterval(() => {
        if (!analyser || !active) return;
        analyser.getByteTimeDomainData(timeDomainBuffer);
        let sumSq = 0;
        for (let i = 0; i < timeDomainBuffer.length; i += 1) {
          const centered = (timeDomainBuffer[i] - 128) / 128;
          sumSq += centered * centered;
        }
        const rms = Math.sqrt(sumSq / timeDomainBuffer.length);
        const scaled = Math.min(1, rms * 2.8);
        currentEnergy = currentEnergy * 0.65 + scaled * 0.35;

        totalSamples += 1;
        energySum += scaled;
        if (scaled < 0.04) {
          silentSamples += 1;
        }
      }, 100);
    },

    getWaveform(): Uint8Array {
      if (!analyser || !active) {
        return new Uint8Array(128).fill(128);
      }
      analyser.getByteTimeDomainData(timeDomainBuffer);
      return timeDomainBuffer;
    },

    getCurrentEnergy(): number {
      return active ? Math.min(1, Math.max(0, currentEnergy)) : 0;
    },

    stop(wordCount: number): AudioMetrics {
      const elapsedSec =
        startedAt > 0 ? Math.max(1, Math.round((Date.now() - startedAt) / 1000)) : 1;
      const avgEnergy =
        totalSamples > 0
          ? Number(Math.min(1, Math.max(0, energySum / totalSamples)).toFixed(2))
          : 0;
      const pauseRatio =
        totalSamples > 0
          ? Number(Math.min(1, Math.max(0, silentSamples / totalSamples)).toFixed(2))
          : 0;
      const safeWords = Math.max(0, Math.round(wordCount));
      const estimatedWpm =
        safeWords > 0 ? Math.round((safeWords / elapsedSec) * 60) : 0;

      stopResources();
      currentEnergy = 0;
      startedAt = 0;

      return {
        durationSec: elapsedSec,
        avgEnergy,
        pauseRatio,
        estimatedWpm,
        paceLabel: classifyPace(estimatedWpm),
      };
    },

    dispose(): void {
      stopResources();
      currentEnergy = 0;
      startedAt = 0;
    },
  };
}

function createSeamlessNoiseBuffer(ctx: AudioContext, kind: 'pink' | 'brown'): AudioBuffer {
  const durationSec = 3;
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  if (kind === 'pink') {
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      const sample = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
      data[i] = sample * 0.11;
    }
  } else {
    let lastOut = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 3.2;
    }
  }

  // Crossfade lembut di ujung loop agar pengulangan mulus tanpa klik
  const fadeSamples = Math.min(Math.floor(ctx.sampleRate * 0.15), Math.floor(length / 6));
  for (let i = 0; i < fadeSamples; i += 1) {
    const t = i / fadeSamples;
    const endIdx = length - fadeSamples + i;
    const blended = data[endIdx] * (1 - t) + data[i] * t;
    data[i] = blended;
    data[endIdx] = blended;
  }

  return buffer;
}

export function createAmbientSynth(): AmbientSynth {
  let masterGain: GainNode | null = null;
  let activeNodes: AudioNode[] = [];
  let activeSources: Array<AudioBufferSourceNode | OscillatorNode> = [];
  let currentSound: AmbientSound = 'none';
  let currentVolume = 0.45;
  let stopTimer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;

  const cleanupGraph = () => {
    if (stopTimer !== null) {
      clearTimeout(stopTimer);
      stopTimer = null;
    }
    for (const src of activeSources) {
      try {
        src.stop();
      } catch {
        // sudah berhenti
      }
      try {
        src.disconnect();
      } catch {
        // abaikan
      }
    }
    for (const node of activeNodes) {
      try {
        node.disconnect();
      } catch {
        // abaikan
      }
    }
    activeSources = [];
    activeNodes = [];
  };

  const applyVolume = (vol: number) => {
    const clamped = Math.min(1, Math.max(0, vol));
    currentVolume = clamped;
    if (!masterGain || !sharedAudioContext || sharedAudioContext.state === 'closed') return;
    const now = sharedAudioContext.currentTime;
    const targetGain = currentSound === 'none' ? 0 : clamped * 0.42;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(masterGain.gain.value, now);
    masterGain.gain.linearRampToValueAtTime(targetGain, now + 0.18);
  };

  return {
    async setSound(sound: AmbientSound, volume?: number): Promise<void> {
      if (disposed) return;
      if (typeof volume === 'number' && Number.isFinite(volume)) {
        currentVolume = Math.min(1, Math.max(0, volume));
      }
      currentSound = sound;

      const ctx = getOrCreateSharedContext();
      if (!ctx) return;

      try {
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
      } catch {
        // Autoplay mungkin diblokir; tetap lanjutkan setup atau biarkan UI menampilkan tombol aktifkan
      }

      if (disposed) return;

      cleanupGraph();

      if (!masterGain || masterGain.context !== ctx) {
        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0, ctx.currentTime);
        masterGain.connect(ctx.destination);
      }

      if (sound === 'none') {
        applyVolume(currentVolume);
        return;
      }

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.loop = true;

      if (sound === 'rain') {
        noiseSrc.buffer = createSeamlessNoiseBuffer(ctx, 'pink');
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(240, ctx.currentTime);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1750, ctx.currentTime);

        noiseSrc.connect(hp);
        hp.connect(lp);
        lp.connect(masterGain);

        activeNodes.push(hp, lp);
        activeSources.push(noiseSrc);
        noiseSrc.start(ctx.currentTime);
      } else if (sound === 'ocean') {
        noiseSrc.buffer = createSeamlessNoiseBuffer(ctx, 'brown');
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(420, ctx.currentTime);

        const waveGain = ctx.createGain();
        waveGain.gain.setValueAtTime(0.65, ctx.currentTime);

        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(0.11, ctx.currentTime);

        const lfoGainDepth = ctx.createGain();
        lfoGainDepth.gain.setValueAtTime(0.28, ctx.currentTime);

        const lfoFreqDepth = ctx.createGain();
        lfoFreqDepth.gain.setValueAtTime(180, ctx.currentTime);

        lfo.connect(lfoGainDepth);
        lfoGainDepth.connect(waveGain.gain);

        lfo.connect(lfoFreqDepth);
        lfoFreqDepth.connect(lp.frequency);

        noiseSrc.connect(lp);
        lp.connect(waveGain);
        waveGain.connect(masterGain);

        activeNodes.push(lp, waveGain, lfoGainDepth, lfoFreqDepth);
        activeSources.push(noiseSrc, lfo);
        noiseSrc.start(ctx.currentTime);
        lfo.start(ctx.currentTime);
      } else {
        noiseSrc.buffer = createSeamlessNoiseBuffer(ctx, 'brown');
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(340, ctx.currentTime);

        noiseSrc.connect(lp);
        lp.connect(masterGain);

        activeNodes.push(lp);
        activeSources.push(noiseSrc);
        noiseSrc.start(ctx.currentTime);
      }

      applyVolume(currentVolume);
    },

    setVolume(volume: number): void {
      if (disposed) return;
      applyVolume(volume);
    },

    stop(): void {
      currentSound = 'none';
      if (stopTimer !== null) {
        clearTimeout(stopTimer);
        stopTimer = null;
      }
      if (masterGain && sharedAudioContext && sharedAudioContext.state === 'running') {
        const now = sharedAudioContext.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(masterGain.gain.value, now);
        masterGain.gain.linearRampToValueAtTime(0, now + 0.08);
        stopTimer = setTimeout(() => {
          stopTimer = null;
          cleanupGraph();
        }, 95);
        return;
      }
      cleanupGraph();
    },

    dispose(): void {
      disposed = true;
      currentSound = 'none';
      cleanupGraph();
      if (masterGain) {
        try {
          masterGain.disconnect();
        } catch {
          // abaikan
        }
        masterGain = null;
      }
    },
  };
}
