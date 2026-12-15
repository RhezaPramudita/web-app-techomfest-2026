import {
  STORE_VERSION,
  scoreToTier,
  type AudioMetrics,
  type RecoveryRecord,
  type RedaStore,
  type UnloadSession,
} from './types.ts';

export interface DemoScenario {
  id: string;
  label: string;
  timeLabel: string;
  transcript: string;
  audioMetrics: AudioMetrics;
}

export const DEMO_SCENARIOS: readonly DemoScenario[] = [
  {
    id: 'deadline-panitia',
    label: 'Deadline & Kepanitiaan',
    timeLabel: '22.30 WIB',
    transcript:
      'Aduh pusing banget malam ini tugas kuliah deadline besok pagi, sementara grup panitia minta revisi desain sekarang juga. Kemarin cuma tidur 4 jam, mata perih dan rasanya stres banget takut gak keburu semua.',
    audioMetrics: {
      durationSec: 42,
      avgEnergy: 0.74,
      pauseRatio: 0.11,
      estimatedWpm: 162,
      paceLabel: 'cepat',
    },
  },
  {
    id: 'overthinking',
    label: 'Overthinking & Bandingkan Diri',
    timeLabel: '23.15 WIB',
    transcript:
      'Mau tidur tapi kepikiran terus, rasanya tertinggal jauh dibanding teman seangkatan yang udah dapat magang bagus dan menang lomba. Jadi overthinking dan cemas soal masa depan, khawatir salah langkah, padahal badan udah capek banget.',
    audioMetrics: {
      durationSec: 38,
      avgEnergy: 0.56,
      pauseRatio: 0.22,
      estimatedWpm: 132,
      paceLabel: 'normal',
    },
  },
  {
    id: 'lelah-remote',
    label: 'Lelah Kerja Remote',
    timeLabel: '19.45 WIB',
    transcript:
      'Dari pagi sampai malam kerja remote di depan laptop terus buat panggilan zoom dan balas notifikasi chat grup kerjaan yang masih masuk di luar jam kerja. Mata perih, bahu kaku, dan susah berhenti mikirin layar padahal udah jam delapan malam.',
    audioMetrics: {
      durationSec: 46,
      avgEnergy: 0.44,
      pauseRatio: 0.29,
      estimatedWpm: 98,
      paceLabel: 'lambat',
    },
  },
];

function makePastTimestamp(base: Date, daysAgo: number, hour: number, minute: number): string {
  if (daysAgo === 0) {
    const safeMs = Math.max(0, base.getTime() - 45 * 60_000);
    return new Date(safeMs).toISOString();
  }
  const d = new Date(base.getTime());
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function createDemoStore(now: Date = new Date()): RedaStore {
  const sessions: UnloadSession[] = [
    {
      id: 'demo-7',
      createdAt: makePastTimestamp(now, 0, 16, 40),
      inputMode: 'demo',
      transcript:
        'Seharian menatap layar laptop ngerjain revisi tugas dan laporan, mulai terasa jenuh tapi masih berusaha atur batas istirahat sore ini.',
      audioMetrics: {
        durationSec: 34,
        avgEnergy: 0.49,
        pauseRatio: 0.24,
        estimatedWpm: 118,
        paceLabel: 'normal',
      },
      analysis: {
        isCrisis: false,
        loadScore: 46,
        loadTier: scoreToTier(46),
        emotionLabel: 'Jenuh & Butuh Jeda',
        summary: 'Beban layar dan target tugas sore ini mulai menumpuk, namun ritmemu masih cukup terkendali.',
        triggers: ['#LayarBerlebih', '#Deadline'],
        vocalNote: 'Tempo bicara relatif stabil (~118 kata/menit, jeda 24%).',
        inControl: [
          'Menutup tab yang tidak relevan untuk 30 menit ke depan.',
          'Mengambil jeda mata 20-20-20 sebelum lanjut merapikan satu bagian tugas.',
        ],
        letGo: [
          'Dorongan menyelesaikan seluruh daftar revisi sekaligus dalam satu duduk.',
          'Pesan grup yang tidak mendesak untuk malam ini.',
        ],
        microSteps: [
          {
            id: 'step-1',
            text: 'Jauhkan pandangan dari layar selama 2 menit dan minum segelas air.',
            durationLabel: '2 menit',
            done: false,
          },
          {
            id: 'step-2',
            text: 'Rapikan 1 sub-bagian laporan paling ringan selama 10 menit lalu berhenti.',
            durationLabel: '10 menit',
            done: false,
          },
        ],
        reframe: 'Berhenti sejenak saat masih punya sisa energi jauh lebih bijak daripada memaksa sampai tumbang.',
        source: 'local',
      },
      breathingCompleted: false,
      isDemo: true,
    },
    {
      id: 'demo-6',
      createdAt: makePastTimestamp(now, 1, 9, 30),
      inputMode: 'text',
      transcript:
        'Pagi ini tidur cukup nyenyak dan kepala jauh lebih ringan. Tinggal menyicil catatan kuliah minggu depan pelan-pelan.',
      analysis: {
        isCrisis: false,
        loadScore: 31,
        loadTier: scoreToTier(31),
        emotionLabel: 'Tenang & Terkendali',
        summary: 'Kondisi mentalmu pagi ini tergolong ringan dengan ritme yang sehat.',
        triggers: ['#Lainnya'],
        inControl: [
          'Memilih satu prioritas kecil pagi ini selagi fokus masih segar.',
          'Menjaga ritme jeda pendek tiap 45 menit bekerja.',
        ],
        letGo: [
          'Kekhawatiran berlebih tentang jadwal minggu depan sebelum waktunya.',
          'Tekanan untuk mengisi setiap jam kosong dengan kesibukan.',
        ],
        microSteps: [
          {
            id: 'step-1',
            text: 'Tulis 1 hal paling penting yang ingin selesai sebelum makan siang.',
            durationLabel: '3 menit',
            done: true,
          },
        ],
        reframe: 'Hari yang ringan bukan berarti kurang produktif — itu ruang napas yang memang kamu butuhkan.',
        source: 'local',
      },
      breathingCompleted: false,
      isDemo: true,
    },
    {
      id: 'demo-5',
      createdAt: makePastTimestamp(now, 2, 23, 5),
      inputMode: 'voice',
      transcript:
        'Malam ini kepikiran terus lihat teman-teman di media sosial udah banyak pencapaian, jadi overthinking soal masa depan dan merasa tertinggal.',
      audioMetrics: {
        durationSec: 40,
        avgEnergy: 0.58,
        pauseRatio: 0.19,
        estimatedWpm: 136,
        paceLabel: 'normal',
      },
      analysis: {
        isCrisis: false,
        loadScore: 68,
        loadTier: scoreToTier(68),
        emotionLabel: 'Cemas & Lelah Batin',
        summary: 'Perbandingan sosial menjelang tidur memicu overthinking dan menguras ketenanganmu malam ini.',
        triggers: ['#Overthinking', '#TekananSosial'],
        vocalNote: 'Tempo bicara relatif stabil (~136 kata/menit, jeda 19%).',
        inControl: [
          'Menutup aplikasi media sosial dan menjauhkan ponsel dari jangkauan kasur.',
          'Mengakui satu langkah nyata yang sudah kamu tempuh minggu ini.',
        ],
        letGo: [
          'Linimasa pencapaian orang lain yang tidak mencerminkan keseluruhan proses mereka.',
          'Menuntut kepastian seluruh rencana masa depan malam ini juga.',
        ],
        microSteps: [
          {
            id: 'step-1',
            text: 'Aktifkan mode tidur di ponsel dan letakkan di luar jangkauan tangan.',
            durationLabel: '2 menit',
            done: true,
          },
          {
            id: 'step-2',
            text: 'Jalani 3 siklus napas 4-7-8 di Ruang Reda sebelum memejamkan mata.',
            durationLabel: '3 menit',
            done: true,
          },
        ],
        reframe: 'Setiap orang berjalan di jalur dan musim yang berbeda; membandingkan bab awalmu dengan sorotan orang lain hanya melelahkan diri.',
        source: 'ai',
      },
      breathingCompleted: true,
      recoveryNote: 'lebih_lega',
      releasedLetGo: [0],
      isDemo: true,
    },
    {
      id: 'demo-4',
      createdAt: makePastTimestamp(now, 3, 21, 45),
      inputMode: 'voice',
      transcript:
        'Kamis malam ini rasanya penuh sekali, deadline proyek kelompok mepet besok sementara kemarin cuma tidur 4 jam dan mata udah perih.',
      audioMetrics: {
        durationSec: 44,
        avgEnergy: 0.71,
        pauseRatio: 0.12,
        estimatedWpm: 158,
        paceLabel: 'cepat',
      },
      analysis: {
        isCrisis: false,
        loadScore: 79,
        loadTier: scoreToTier(79),
        emotionLabel: 'Kewalahan & Lelah Fisik',
        summary: 'Kombinasi deadline mendesak dan kurang tidur membuat kapasitas fokusmu malam ini melewati batas nyaman.',
        triggers: ['#Deadline', '#KurangTidur'],
        vocalNote: 'Tempo bicara cepat (~158 kata/menit, jeda 12%) — ikut menaikkan indikator ketegangan.',
        inControl: [
          'Menyepakati pembagian bagian paling penting bersama tim agar tidak ditanggung sendiri.',
          'Menetapkan jam berhenti layar malam ini supaya tubuh tetap mendapat waktu tidur.',
        ],
        letGo: [
          'Perfeksionisme detail kecil yang bisa dipoles besok pagi.',
          'Rasa bersalah karena tubuh memang butuh tidur.',
        ],
        microSteps: [
          {
            id: 'step-1',
            text: 'Kirim 1 pesan singkat ke kelompok untuk konfirmasi batas pengerjaan malam ini.',
            durationLabel: '2 menit',
            done: true,
          },
          {
            id: 'step-2',
            text: 'Tutup laptop tepat waktu dan lakukan jeda napas 60 detik sebelum tidur.',
            durationLabel: '1 menit',
            done: true,
          },
        ],
        reframe: 'Tidur yang cukup malam ini bukan menunda tanggung jawab — itu bahan bakar agar kamu bisa berpikir jernih besok.',
        source: 'ai',
      },
      breathingCompleted: true,
      recoveryNote: 'lebih_lega',
      releasedLetGo: [0, 1],
      isDemo: true,
    },
    {
      id: 'demo-3',
      createdAt: makePastTimestamp(now, 4, 13, 20),
      inputMode: 'text',
      transcript:
        'Siang ini kebanyakan rapat online beruntun dan notif tugas terus masuk. Kepala agak penuh tapi masih sempat makan siang.',
      analysis: {
        isCrisis: false,
        loadScore: 61,
        loadTier: scoreToTier(61),
        emotionLabel: 'Tegang & Terpecah',
        summary: 'Perpindahan konteks antar rapat dan notifikasi membuat fokus siang ini terasa terpecah.',
        triggers: ['#LayarBerlebih', '#Deadline'],
        inControl: [
          'Menonaktifkan notifikasi non-darurat selama 30 menit ke depan.',
          'Memilih satu tugas tunggal sebelum membuka pesan lagi.',
        ],
        letGo: [
          'Ekspektasi harus membalas setiap chat kerja dalam hitungan detik.',
          'Hasil rapat yang bukan menjadi tanggung jawab langsungmu.',
        ],
        microSteps: [
          {
            id: 'step-1',
            text: 'Bisukan grup chat selama 30 menit dan lakukan peregangan bahu.',
            durationLabel: '3 menit',
            done: true,
          },
        ],
        reframe: 'Melambat satu langkah agar fokus menyatu jauh lebih efektif daripada membalas semuanya sekaligus.',
        source: 'local',
      },
      breathingCompleted: false,
      isDemo: true,
    },
    {
      id: 'demo-2',
      createdAt: makePastTimestamp(now, 5, 22, 15),
      inputMode: 'voice',
      transcript:
        'Selasa malam bener-bener numpuk semua: revisi laporan praktikum deadline besok, panitia acara minta rundown malam ini juga, padahal udah begadang dua hari.',
      audioMetrics: {
        durationSec: 48,
        avgEnergy: 0.76,
        pauseRatio: 0.1,
        estimatedWpm: 166,
        paceLabel: 'cepat',
      },
      analysis: {
        isCrisis: false,
        loadScore: 82,
        loadTier: scoreToTier(82),
        emotionLabel: 'Kewalahan & Tegang Tinggi',
        summary: 'Tekanan deadline kuliah, beban kepanitiaan, dan utang tidur datang bersamaan malam ini.',
        triggers: ['#Deadline', '#Organisasi', '#KurangTidur'],
        vocalNote: 'Tempo bicara cepat (~166 kata/menit, jeda 10%) — ikut menaikkan indikator ketegangan.',
        inControl: [
          'Mengkomunikasikan ke koordinator panitia bagian mana yang realistis dikirim besok pagi.',
          'Menghentikan kerja layar setelah satu langkah darurat selesai.',
        ],
        letGo: [
          'Keinginan menyenangkan semua orang di grup kepanitiaan malam ini.',
          'Komentar terburu-buru di grup chat yang di luar kendalimu.',
        ],
        microSteps: [
          {
            id: 'step-1',
            text: 'Kirim batas waktu revisi ke grup panitia agar tidak dikejar malam ini.',
            durationLabel: '2 menit',
            done: true,
          },
          {
            id: 'step-2',
            text: 'Lakukan jeda napas Box Breathing 60 detik lalu tutup laptop.',
            durationLabel: '1 menit',
            done: true,
          },
        ],
        reframe: 'Menjaga batas dirimu sendiri bukan egois — itu syarat agar kamu tetap bisa hadir untuk hal-hal penting besok.',
        source: 'ai',
      },
      breathingCompleted: true,
      recoveryNote: 'lebih_lega',
      releasedLetGo: [0],
      isDemo: true,
    },
    {
      id: 'demo-1',
      createdAt: makePastTimestamp(now, 6, 17, 10),
      inputMode: 'text',
      transcript:
        'Sore ini selesai rapat divisi kepanitiaan, jadwal minggu ini mulai padat dengan tugas dan proker yang barengan.',
      analysis: {
        isCrisis: false,
        loadScore: 54,
        loadTier: scoreToTier(54),
        emotionLabel: 'Waspada & Mulai Lelah',
        summary: 'Padatnya agenda organisasi dan tugas awal minggu mulai menuntut pengaturan batas waktu.',
        triggers: ['#Organisasi', '#Deadline'],
        inControl: [
          'Memetakan 2 prioritas utama minggu ini agar tidak semua terasa mendesak.',
          'Menyisihkan waktu istirahat sore sebelum lanjut aktivitas malam.',
        ],
        letGo: [
          'Dinamika rapat yang tidak bisa langsung diubah hari ini.',
          'Kekhawatiran bahwa semua tugas harus beres di hari yang sama.',
        ],
        microSteps: [
          {
            id: 'step-1',
            text: 'Catat 2 hal paling mendesak untuk besok, lalu tutup catatan agenda.',
            durationLabel: '4 menit',
            done: true,
          },
        ],
        reframe: 'Mengenali kepadatan sejak awal memberi kamu ruang untuk mengatur napas sebelum kelelahan.',
        source: 'local',
      },
      breathingCompleted: false,
      isDemo: true,
    },
  ];

  const recoveries: RecoveryRecord[] = [
    {
      id: 'demo-rec-1',
      createdAt: makePastTimestamp(now, 5, 22, 25),
      sessionId: 'demo-2',
      triggers: ['#Deadline', '#Organisasi', '#KurangTidur'],
      pattern: 'box',
      sound: 'rain',
      outcome: 'lebih_lega',
    },
    {
      id: 'demo-rec-2',
      createdAt: makePastTimestamp(now, 3, 21, 55),
      sessionId: 'demo-4',
      triggers: ['#Deadline', '#KurangTidur'],
      pattern: 'box',
      sound: 'rain',
      outcome: 'lebih_lega',
    },
    {
      id: 'demo-rec-3',
      createdAt: makePastTimestamp(now, 2, 23, 15),
      sessionId: 'demo-5',
      triggers: ['#Overthinking', '#TekananSosial'],
      pattern: '478',
      sound: 'ocean',
      outcome: 'lebih_lega',
    },
  ];

  return {
    version: STORE_VERSION,
    sessions,
    recoveries,
    hasUserInteracted: false,
  };
}
