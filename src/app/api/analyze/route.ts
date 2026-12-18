import { buildCrisisResult, detectCrisis } from '@/lib/crisis-guard';
import { analyzeTranscriptHybrid } from '@/lib/hybrid-analyzer';
import type { AudioMetrics } from '@/lib/types';

function sanitizeAudioMetrics(raw: unknown): AudioMetrics | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const { durationSec, avgEnergy, pauseRatio, estimatedWpm, paceLabel } = obj;

  if (
    typeof durationSec !== 'number' ||
    !Number.isFinite(durationSec) ||
    typeof avgEnergy !== 'number' ||
    !Number.isFinite(avgEnergy) ||
    typeof pauseRatio !== 'number' ||
    !Number.isFinite(pauseRatio) ||
    typeof estimatedWpm !== 'number' ||
    !Number.isFinite(estimatedWpm) ||
    (paceLabel !== 'lambat' && paceLabel !== 'normal' && paceLabel !== 'cepat')
  ) {
    return undefined;
  }

  return {
    durationSec: Math.max(0, durationSec),
    avgEnergy: Math.min(1, Math.max(0, avgEnergy)),
    pauseRatio: Math.min(1, Math.max(0, pauseRatio)),
    estimatedWpm: Math.max(0, estimatedWpm),
    paceLabel,
  };
}

export async function POST(request: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object') {
      return Response.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Body JSON tidak valid.' }, { status: 400 });
  }

  const transcript = typeof body.transcript === 'string' ? body.transcript.trim() : '';
  if (transcript.length > 3000) {
    return Response.json(
      { error: 'Curhatan terlalu panjang (maksimal 3000 karakter).' },
      { status: 400 },
    );
  }

  const audioMetrics = sanitizeAudioMetrics(body.audioMetrics);
  if (detectCrisis(transcript)) {
    return Response.json(buildCrisisResult(audioMetrics), { status: 200 });
  }

  if (transcript.length < 10) {
    return Response.json(
      { error: 'Curhatan terlalu singkat, ceritakan minimal 10 karakter ya.' },
      { status: 400 },
    );
  }

  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'anonymous';

  const result = await analyzeTranscriptHybrid(
    { transcript, audioMetrics },
    { apiKey: process.env.GEMINI_API_KEY, ip },
  );

  return Response.json(result, { status: 200 });
}