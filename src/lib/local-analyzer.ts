import { scoreToTier, type AnalysisResult, type AudioMetrics, type MicroStep, type TriggerTag } from './types.ts';
import { buildCrisisResult, detectCrisis } from './crisis-guard.ts';

const TRIGGER_KEYWORDS: Record<Exclude<TriggerTag, '#Lainnya'>, string[]> = {
  '#Deadline': ['deadline', 'tugas', 'kuis', 'ujian', 'skripsi', 'laporan', 'revisi', 'presentasi', 'project', 'proyek'],
  '#KurangTidur': ['kurang tidur', 'begadang', 'ngantuk', 'insomnia', 'tidur 3 jam', 'tidur 4 jam', 'tidur 2 jam', 'belum tidur', 'mata perih'],
  '#Organisasi': ['panitia', 'kepanitiaan', 'organisasi', 'ukm', 'rapat', 'proker', 'divisi', 'himpunan'],
  '#Overthinking': ['overthinking', 'mikir terus', 'cemas', 'takut gagal', 'ragu', 'khawatir', 'masa depan', 'bingung'],
  '#LayarBerlebih': ['layar', 'mata perih', 'scroll', 'notif', 'notifikasi', 'chat grup', 'zoom', 'remote', 'laptop'],
  '#TekananSosial': ['bandingkan', 'dibanding', 'tertinggal', 'teman', 'orang tua', 'ekspektasi', 'sendirian', 'kesepian'],
  '#Finansial': ['uang', 'duit', 'biaya', 'tagihan', 'gaji', 'bayar', 'kos', 'ekonomi'],
};

const HIGH_STRESS_WORDS = [
  'stres', 'stress', 'burnout', 'pusing', 'kewalahan', 'panik', 'nangis',
  'capek banget', 'lelah', 'perih', 'mumet', 'tertekan', 'sesak', 'gak kuat', 'numpuk', 'berat banget',
];

const MODERATE_STRESS_WORDS = [
  'capek', 'bingung', 'cemas', 'takut', 'khawatir', 'ragu', 'kacau', 'revisi', 'kuis', 'begadang', 'sakit kepala',
];

const CALM_WORDS = ['santai', 'tenang', 'lumayan', 'aman', 'lega', 'cukup baik'];

export function formatVocalNote(audioMetrics?: AudioMetrics): string | undefined {
  if (!audioMetrics) return undefined;
  const wpm = Math.round(audioMetrics.estimatedWpm);
  if (wpm <= 0) {
    return `Sesi suara terekam (${Math.round(audioMetrics.durationSec)} detik).`;
  }
  const pausePct = Math.round(audioMetrics.pauseRatio * 100);

  if (audioMetrics.paceLabel === 'cepat' || wpm > 145) {
    return `Tempo bicara cepat (~${wpm} kata/menit, jeda ${pausePct}%) — ikut menaikkan indikator ketegangan.`;
  }
  if (audioMetrics.paceLabel === 'lambat' || wpm < 105) {
    return `Tempo bicara melambat (~${wpm} kata/menit, jeda ${pausePct}%) — indikasi energi mulai terkuras.`;
  }
  return `Tempo bicara relatif stabil (~${wpm} kata/menit, jeda ${pausePct}%).`;
}

function hasTerm(text: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

function extractTriggers(text: string): TriggerTag[] {
  const found: TriggerTag[] = [];
  for (const [tag, words] of Object.entries(TRIGGER_KEYWORDS) as [Exclude<TriggerTag, '#Lainnya'>, string[]][]) {
    if (words.some((w) => hasTerm(text, w))) found.push(tag);
  }
  return found.length > 0 ? found.slice(0, 4) : ['#Lainnya'];
}

function buildSteps(loadScore: number, triggers: TriggerTag[]): MicroStep[] {
  if (loadScore >= 75) {
    const first = triggers.includes('#Organisasi') || triggers.includes('#Deadline')
      ? { text: 'Kirim 1 pesan batas waktu singkat agar kamu tidak dikejar malam ini.', durationLabel: '2 menit' }
      : { text: 'Tutup tab/notifikasi yang paling bising dan minum segelas air.', durationLabel: '2 menit' };
    const second = triggers.includes('#KurangTidur')
      ? { text: 'Matikan layar lebih awal malam ini — lanjutkan sisanya dengan kepala segar besok.', durationLabel: 'Malam ini' }
      : { text: 'Ambil jeda napas 60 detik di Ruang Reda sebelum menyentuh tugas lagi.', durationLabel: '1 menit' };
    return [
      { id: 'step-1', ...first, done: false },
      { id: 'step-2', ...second, done: false },
    ];
  }

  return [
    {
      id: 'step-1',
      text: 'Pilih 1 bagian paling kecil yang bisa dibereskan dalam 10 menit tanpa berpindah tab.',
      durationLabel: '10 menit',
      done: false,
    },
    {
      id: 'step-2',
      text: 'Catat sisa hal yang belum mendesak untuk besok, lalu tutup daftar pikiranmu.',
      durationLabel: '3 menit',
      done: false,
    },
  ];
}

export function analyzeLocally(transcript: string, audioMetrics?: AudioMetrics): AnalysisResult {
  if (detectCrisis(transcript)) {
    return buildCrisisResult(audioMetrics);
  }

  const lower = transcript.toLowerCase();
  const triggers = extractTriggers(lower);

  let score = 28;
  score += Math.min(32, HIGH_STRESS_WORDS.filter((w) => hasTerm(lower, w)).length * 8);
  score += Math.min(18, MODERATE_STRESS_WORDS.filter((w) => hasTerm(lower, w)).length * 5);
  score -= Math.min(18, CALM_WORDS.filter((w) => hasTerm(lower, w)).length * 6);
  score += Math.min(12, Math.max(0, triggers.length - 1) * 4);

  if (audioMetrics) {
    if (audioMetrics.estimatedWpm > 145 && audioMetrics.pauseRatio < 0.18) score += 8;
    if (audioMetrics.avgEnergy > 0.65) score += 4;
  }

  const loadScore = Math.round(Math.min(100, Math.max(0, score)));
  const loadTier = scoreToTier(loadScore);

  const emotionLabel =
    loadTier === 'tinggi'
      ? 'Kewalahan & Lelah Mental'
      : loadTier === 'sedang'
        ? 'Tegang & Butuh Jeda'
        : 'Relatif Terkendali';

  const summary =
    loadTier === 'tinggi'
      ? `Beberapa tekanan (${triggers.slice(0, 2).join(', ')}) datang bersamaan sehingga kapasitas fokusmu sedang penuh.`
      : loadTier === 'sedang'
        ? `Ada beban pikiran di sekitar ${triggers[0]} yang mulai menyita perhatian, tapi masih bisa diurai pelan-pelan.`
        : 'Kondisi beban pikiranmu tergolong ringan dan masih dalam batas sehat.';

  const inControl = [
    triggers.includes('#Organisasi') || triggers.includes('#Deadline')
      ? 'Menetapkan batas waktu yang realistis dan memilih satu prioritas terkecil.'
      : 'Menentukan satu hal paling ringan yang benar-benar perlu diurus hari ini.',
    triggers.includes('#KurangTidur') || triggers.includes('#LayarBerlebih')
      ? 'Memberi jeda layar dan memprioritaskan waktu istirahat tubuh.'
      : 'Mengambil jeda singkat agar pikiran tidak terus berputar di tempat yang sama.',
  ];

  const letGo = [
    'Tuntutan bahwa semua hal harus beres sempurna saat ini juga.',
    triggers.includes('#TekananSosial') || triggers.includes('#Overthinking')
      ? 'Kecepatan pencapaian dan ekspektasi orang lain yang berada di luar kendalimu.'
      : 'Keramaian pesan atau kekhawatiran skenario terburuk sebelum waktunya.',
  ];

  const reframe =
    loadTier === 'tinggi'
      ? 'Menunda sebagian beban agar dirimu tetap utuh bukanlah kegagalan — itu cara menjaga napas panjang.'
      : 'Kamu tidak perlu membereskan semuanya sekaligus; cukup satu langkah tenang hari ini.';

  return {
    isCrisis: false,
    loadScore,
    loadTier,
    emotionLabel,
    summary,
    triggers,
    ...(audioMetrics ? { vocalNote: formatVocalNote(audioMetrics) } : {}),
    inControl,
    letGo,
    microSteps: buildSteps(loadScore, triggers),
    reframe,
    source: 'local',
  };
}