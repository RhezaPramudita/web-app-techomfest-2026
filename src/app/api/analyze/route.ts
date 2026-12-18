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

const MAX_BODY_BYTES = 16_384;

export async function POST(request: Request): Promise<Response> {
  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  if (!contentType.includes('application/json')) {
    return Response.json(
      { error: 'Content-Type wajib application/json.' },
      { status: 415 },
    );
  }

  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return Response.json(
      { error: 'Ukuran permintaan terlalu besar.' },
      { status: 413 },
    );
  }

  let body: Record<string, unknown>;
  try {
    const rawBody = await request.text();
    if (rawBody.length > MAX_BODY_BYTES) {
      return Response.json(
        { error: 'Ukuran permintaan terlalu besar.' },
        { status: 413 },
      );
    }
    const parsed: unknown = JSON.parse(rawBody);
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

  const ip =
    request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ||
    'anonymous';

  const result = await analyzeTranscriptHybrid(
    { transcript, audioMetrics },
    { apiKey: process.env.GEMINI_API_KEY, ip },
  );

  return Response.json(result, { status: 200 });
}