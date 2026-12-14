import { buildCrisisResult, detectCrisis } from './crisis-guard.ts';
import { analyzeLocally, formatVocalNote } from './local-analyzer.ts';
import { checkRateLimit } from './rate-limit.ts';
import {
  normalizeAnalysisResult,
  TRIGGER_TAXONOMY,
  type AnalysisResult,
  type AudioMetrics,
} from './types.ts';

const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

function buildPrompt(transcript: string, audioMetrics?: AudioMetrics): string {
  const vocalContext = audioMetrics
    ? `Sinyal suara lokal: durasi ${Math.round(audioMetrics.durationSec)} dtk, tempo ~${Math.round(audioMetrics.estimatedWpm)} kata/menit (${audioMetrics.paceLabel}), jeda hening ${Math.round(audioMetrics.pauseRatio * 100)}%, energi ${audioMetrics.avgEnergy.toFixed(2)}.`
    : 'Input berupa teks tanpa sinyal suara.';

  return [
    'Kamu adalah asisten digital wellbeing berbahasa Indonesia yang tenang, hangat, ringkas, dan tidak menggurui (bukan psikolog/dokter).',
    'Analisis curhatan berikut dan kembalikan HANYA JSON valid dengan struktur persis:',
    '{',
    '  "loadScore": number (0-100),',
    '  "emotionLabel": string (2-4 kata Bahasa Indonesia),',
    '  "summary": string (1 kalimat ringkas situasi user),',
    `  "triggers": string[] (1-4 tag HANYA dari: ${TRIGGER_TAXONOMY.join(', ')}),`,
    '  "inControl": string[] (2-3 hal konkret yang bisa diatur user saat ini),',
    '  "letGo": string[] (2-3 hal di luar kendali yang perlu dilepaskan dulu),',
    '  "microSteps": [{ "text": string, "durationLabel": string }] (maksimal 2 aksi kecil 2-15 menit; WAJIB prioritaskan rem darurat/batas waktu/istirahat jika loadScore >= 75),',
    '  "reframe": string (1 kalimat penenang membumi tanpa toxic positivity)',
    '}',
    vocalContext,
    `Curhatan: """${transcript}"""`,
  ].join('\n');
}

export async function analyzeTranscriptHybrid(
  input: { transcript: string; audioMetrics?: AudioMetrics },
  opts: {
    apiKey?: string;
    fetchImpl?: typeof fetch;
    ip?: string;
    now?: number;
  } = {},
): Promise<AnalysisResult> {
  const { transcript, audioMetrics } = input;

  if (detectCrisis(transcript)) {
    return buildCrisisResult(audioMetrics);
  }

  const apiKey = opts.apiKey?.trim() ?? '';
  const ip = opts.ip ?? 'anonymous';
  const fetchImpl = opts.fetchImpl ?? fetch;

  if (!apiKey || !checkRateLimit(ip, 20, 60_000, opts.now)) {
    return analyzeLocally(transcript, audioMetrics);
  }

  try {
    const response = await fetchImpl(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildPrompt(transcript, audioMetrics) }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.4,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
      signal: AbortSignal.timeout(6000),
    });

    if (!response.ok) {
      return analyzeLocally(transcript, audioMetrics);
    }

    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
    };
    const parts = payload?.candidates?.[0]?.content?.parts ?? [];
    const textPart = parts.find((p) => !p.thought && typeof p.text === 'string');
    const rawText = textPart?.text
      ?.replace(/^```json\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
    if (!rawText) {
      return analyzeLocally(transcript, audioMetrics);
    }

    const parsed: unknown = JSON.parse(rawText);
    const normalized = normalizeAnalysisResult(parsed, 'ai', formatVocalNote(audioMetrics));
    return normalized ?? analyzeLocally(transcript, audioMetrics);
  } catch {
    return analyzeLocally(transcript, audioMetrics);
  }
}