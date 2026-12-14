import type { AnalysisResult, AudioMetrics } from './types.ts';

export interface CrisisResource {
  name: string;
  contact: string;
  note: string;
  href?: string;
}

export const CRISIS_RESOURCES: readonly CrisisResource[] = [
  {
    name: 'Layanan Konseling Kemenkes (Healing119)',
    contact: '119 (ekstensi 8) / healing119.id',
    note: 'Layanan konseling psikologis gratis resmi Kementerian Kesehatan RI.',
    href: 'https://healing119.id',
  },
  {
    name: 'Into The Light Indonesia',
    contact: 'Direktori Layanan Konseling',
    note: 'Daftar layanan kesehatan jiwa dan psikolog terjangkau di Indonesia.',
    href: 'https://www.intothelightid.org/tentang-bunuh-diri/layanan-konseling/',
  },
  {
    name: 'Layanan Darurat Nasional',
    contact: '112',
    note: 'Bebas pulsa 24 jam jika kamu atau orang terdekat sedang dalam bahaya segera.',
    href: 'tel:112',
  },
];

const BENIGN_IDIOMS = /\b(mati kutu|mati gaya|mati lampu|mati angin|mati langkah)\b/g;

const CRISIS_PATTERNS = [
  /\bbunuh diri\b/,
  /\b(meng)?akhiri hidup(ku)?\b/,
  /\b(menyakiti|sakiti|nyakiti|nyakitin)\s+diri\b/,
  /\bself[\s-]?harm\b/,
  /\b(ingin|pengen|mau)\s+mati\b/,
  /\b(tidak|gak|nggak|ga)\s+(ingin|mau|pengen)\s+hidup\b/,
  /\bpotong nadi\b/,
];

export function detectCrisis(text: string): boolean {
  const normalized = text
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(BENIGN_IDIOMS, '');

  return CRISIS_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function buildCrisisResult(audioMetrics?: AudioMetrics): AnalysisResult {
  return {
    isCrisis: true,
    loadScore: 95,
    loadTier: 'tinggi',
    emotionLabel: 'Butuh Dukungan Segera',
    summary:
      'Apa yang kamu rasakan terdengar sangat berat. Kamu tidak harus menanggung ini sendirian — mohon hubungi orang tepercaya atau tenaga profesional sekarang.',
    triggers: ['#Lainnya'],
    ...(audioMetrics
      ? { vocalNote: `Sesi suara terekam (${Math.round(audioMetrics.durationSec)} detik).` }
      : {}),
    inControl: [
      'Menghubungi layanan konseling resmi atau orang terdekat yang kamu percaya sekarang.',
      'Menjauh sejenak dari layar dan menarik napas pelan untuk menenangkan tubuh.',
    ],
    letGo: [
      'Menyelesaikan semua beban atau keputusan besar malam ini juga.',
      'Menghadapi rasa berat ini sendirian tanpa bantuan.',
    ],
    microSteps: [],
    reframe: 'Meminta bantuan saat terasa terlalu berat adalah langkah yang berani dan tepat.',
    source: 'local',
  };
}