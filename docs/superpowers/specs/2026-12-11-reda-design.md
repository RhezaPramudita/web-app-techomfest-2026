# Reda — Dokumen Desain

**Kompetisi:** Web Application Competition TECHCOMFEST 2027 (UKM PCC Polines)  
**Sub-Tema:** Sub-Tema 3 — Smart Lifestyle & Digital Wellbeing (SDG 3: *Good Health and Well-being*)  
**Batas Pengumpulan:** 18 Desember 2026, 23.59 WIB (Final Luring: 27 Januari 2027)  
**Tanggal:** 11 Desember 2026  

---

## 1. Tujuan & Alasan Dibuat

Mahasiswa dan pekerja digital yang sedang stres, kewalahan deadline, atau *burnout* sebenarnya butuh mengeluarkan isi kepala (*cognitive offloading*) agar pikiran kembali jernih. Masalahnya, saat sedang lelah secara mental, mengetik jurnal panjang terasa berat, sementara curhat ke chatbot AI biasa sering malah menjadi obrolan panjang tanpa kejelasan langkah.

**Reda** (*"Redakan isi kepala dalam 60 detik"*) adalah aplikasi web **voice-first mental unload & burnout companion** yang berjalan langsung di browser. Pengguna cukup menekan satu tombol lalu berbicara bebas selama 20–60 detik (atau mengetik, atau mencoba skenario demo 1-klik). Reda membaca sinyal suara secara lokal di perangkat lalu mengubah ocehan yang berantakan menjadi **Peta Beban Pikiran** yang rapi: skor beban, emosi & pemicu utama, **Pilah Kendali** (apa yang bisa diatur sekarang vs. apa yang perlu dilepaskan dulu), dan **maksimal 2 langkah mikro ringan** (2–15 menit) agar pengguna merasa lega, bukan malah terbebani daftar tugas baru. Dari waktu ke waktu, riwayat sesi membentuk **Radar Burnout** pribadi yang memetakan pola pemicu dan jam paling rawan stres.

### Keselarasan dengan Rubrik Penilaian Techcomfest 2027
- **Fungsionalitas & Kinerja Web (30%):** Aplikasi Next.js yang cepat dimuat, tanpa hambatan login, analisis sinyal audio *real-time* di browser, serta sistem hybrid AI + fallback lokal otomatis sehingga fitur inti tidak pernah gagal saat dinilai juri.
- **Kesesuaian Tema & Solusi (25%):** Menyasar langsung manajemen stres, efisiensi kerja, dan kesehatan mental (Sub-Tema 3 / SDG 3) lewat mekanisme *cognitive offloading* + pemetaan pola burnout, bukan sekadar *mood tracker* atau timer pomodoro biasa.
- **Desain UI/UX & Estetika Visual (25% + *Best Visual Aesthetics*):** Nuansa visual malam laut dalam yang tenang (sentuhan halus ke tema *"Champions of the Deep"*), *audio orb* organik yang bereaksi terhadap suara, copywriting Bahasa Indonesia yang hangat, dan responsif di desktop maupun HP.
- **Kelengkapan & Kualitas Demo Video (20%):** Alur demo 2 menit yang kuat dan nyata: bicara curhat berantakan → lihat *orb* bereaksi live → langsung keluar Peta Beban Pikiran → latihan napas 60 detik → pantau pola di Radar Burnout.

---

## 2. Target, Batasan Lingkup, & Hal yang Dihindari

### Target Utama (*Goals*)
1. **Langsung bisa dicoba juri dalam < 10 detik:** Nol hambatan registrasi/login saat membuka tautan hosting.
2. **Berjalan mulus di semua browser & perangkat:** Jalur utama memakai `Web Speech API` (`id-ID`) + `Web Audio API` (`AnalyserNode`). Selalu dilengkapi mode **Ketik** dan **3 skenario demo Bahasa Indonesia 1-klik** agar juri di Firefox, Safari, atau laptop tanpa mikrofon tetap bisa menguji 100% fitur.
3. **Anti-gagal saat API tidak tersedia:** Endpoint server `/api/analyze` otomatis dan mulus beralih ke mesin analisis kognitif Bahasa Indonesia lokal apabila `GEMINI_API_KEY` belum dipasang, kuota habis, offline, atau respons melebihi 6 detik.
4. **Aman secara privasi & etis:** Audio diproses 100% lokal di browser dan tidak pernah diunggah atau disimpan sebagai file rekaman. Riwayat sesi tersimpan di `localStorage` browser dengan tombol **Ekspor JSON** dan **Hapus Semua Data** 1-klik. Dilengkapi *disclaimer* non-medis yang jelas serta **Crisis Safety Guard** deterministik yang mendeteksi indikasi krisis/bahaya diri sebelum pemanggilan AI dan langsung menampilkan kontak bantuan kesehatan jiwa resmi Indonesia.
5. **Kode bersih & mudah dipertanggungjawabkan:** Memenuhi aturan penggunaan AI di rulebook — struktur TypeScript modular dan jelas sehingga tim dapat menjelaskan setiap bagian kode saat verifikasi babak final.

### Di Luar Lingkup (*Non-Goals*)
- Sistem akun pengguna, login/registrasi, database cloud, atau sinkronisasi antar-perangkat.
- Chatbot percakapan multi-giliran (*chat bubble thread*).
- Diagnosis klinis, terapi psikologis, atau penyimpanan rekaman audio mentah.
- Pelacakan *screen time* native OS HP atau pemblokiran aplikasi HP.

### Hal yang Harus Dihindari (*Anti-Goals*)
- Terlihat seperti *to-do list* biasa, timer pomodoro, atau tampilan chat AI generik.
- Menampilkan halaman Radar Burnout yang kosong melompong saat pertama kali dibuka juri (wajib menyediakan data contoh 7 hari yang berlabel jelas dan bisa dihapus 1-klik).
- Crash, loading menggantung, atau memunculkan pesan error mentah ketika diuji tanpa API key.
- Animasi berat atau bundle besar yang membuat web lambat di laptop standar.

---

## 3. Batasan Teknis & Aturan Lomba

- **Orisinal & Tanpa Template:** Dibangun dari nol memakai Next.js + Tailwind CSS; tidak menggunakan website builder maupun template jadi.
- **Aturan Monorepo GitHub:** Satu repository GitHub berisi frontend dan API route server (terpenuhi otomatis oleh Next.js App Router).
- **Hosting Publik Stabil:** Di-deploy publik (target: Vercel) dan harus tetap cepat serta aktif tanpa risiko database tidur mulai 18 Desember 2026 hingga babak final 27 Januari 2027.
- **Environment Lokal:** Node.js v26.13.1, npm 12.2.3, git 2.56.1 (tanpa `pnpm`).
- **Bahasa Aplikasi:** Seluruh antarmuka, contoh demo, wawasan pola, dan pesan keamanan menggunakan **Bahasa Indonesia** yang alami dan menenangkan.
- **Jadwal:** Tersisa 7 hari menuju batas pengumpulan (11–18 Desember 2026), termasuk pengujian, deploy, dan perekaman video demo.

---

## 4. Pendekatan yang Dipertimbangkan

| Pendekatan | Ringkasan | Trade-off |
|---|---|---|
| **A. SPA Local-First** (`React + Vite + Tailwind`) | 100% di browser memakai kamus & aturan Bahasa Indonesia lokal; tanpa backend. | Paling cepat, nol ketergantungan API, argumen privasi terkuat, tetapi kurang luwes menangkap curhatan santai/kompleks. |
| **B. Hybrid Smart Web** (`Next.js + Tailwind`: AI API + Fallback Lokal Otomatis) *(Dipilih)* | Satu proyek Next.js dengan `/api/analyze` memanggil Gemini API (output JSON terstruktur), dibekali mesin analisis lokal Bahasa Indonesia dengan skema identik sebagai cadangan otomatis saat timeout/error/key kosong. Penyimpanan lokal di browser, tanpa login. | Perlu pasang 1 `GEMINI_API_KEY` gratis saat deploy agar mode AI penuh aktif; sedikit lebih terstruktur dari SPA murni, namun memberi hasil demo paling cerdas, anti-gagal, dan bebas perawatan database. |
| **C. Fullstack Login + DB Cloud** (`Next.js + Supabase + AI API`) | Sama seperti B, ditambah akun pengguna & PostgreSQL lintas perangkat. | Menambah kompleksitas auth/DB/keamanan yang minim pengaruh ke rubrik, plus risiko proyek *free-tier* Supabase *paused* otomatis di jeda penyisihan–final. |

**Keputusan:** Dipilih **Pendekatan B**.

---

## 5. Desain Produk & Spesifikasi Fitur

### 5.1 Kerangka Navigasi & Prinsip UX (*Minimalis di Depan, Analitis di Dalam*)
Reda menggabungkan ketenangan emosional dan kedalaman analitis melalui *progressive disclosure*:
- **Saat Curhat (`/`) & Napas (`/tenang`):** layar lapang, minim angka, fokus pada rasa lega, *Audio Orb*, interaksi melepas beban, dan suara ambient.
- **Di Lapisan Hasil & Radar Burnout (`/radar`):** rincian analitis yang terukur — skor beban, sinyal suara (tempo/jeda/energi), tren 7 hari, distribusi pemicu, dan saran ritme pencegahan.

Tiga halaman utama dalam satu kerangka navigasi ringkas (header atas di desktop, navigasi ringkas di mobile), disertai catatan privasi & *disclaimer* non-medis yang halus di bagian bawah:

1. **`/` — Curhat (Studio Curhat Suara & Peta Beban Pikiran)**
2. **`/tenang` — Ruang Reda (Relaksasi Napas 60 Detik & Suara Ambient)**
3. **`/radar` — Radar Burnout (Analisis Pola Mingguan, Riwayat, & Kontrol Privasi)**

**Kontrol Global di Kerangka Navigasi (`AppNav`):**
- **Mode "Temani Kerja" (*Attention Fragmentation Guard*):** Widget ringkas di bar atas yang berjalan lokal memakai `Page Visibility API` untuk melacak durasi menatap layar tanpa jeda serta frekuensi perpindahan tab dalam 10 menit terakhir (*skor fragmentasi fokus 0–100*). Saat durasi nonstop atau pindah tab melewati ambang batas, tab otomatis memutar lonceng lembut *Web Audio API* (di-unlock saat klik mulai), mengubah judul tab menjadi `"Waktunya jeda 60 detik"`, dan memunculkan tawaran jeda cepat ke `/tenang?autostart=1`. Menyediakan pilihan ambang **Normal** (45 menit / 12x pindah tab) dan **Demo Cepat** (15 detik / 3x pindah tab) agar juri dapat langsung mengujinya.
- **Mode Layar Redup Cepat:** Tombol **"Redup"** di navigasi atas yang membuka *overlay* sangat gelap rendah silau berisi 2 tombol besar darurat (**"Napas 60 Detik Sekarang"** dan **"Kontak Bantuan 119 / 112"**) serta tombol tutup — cocok untuk malam hari, mata lelah, atau saat panik.

### 5.2 Halaman 1: Curhat — Studio Unload Suara (`/`)

#### Tahap Input
- **Pemilih Mode:** `Suara` (default jika didukung browser) | `Ketik`.
- **Audio-Reactive Orb (`<canvas>`):**
  - Bola cahaya interaktif di tengah layar yang bernapas pelan saat diam, lalu bergetar/mengembang lembut mengikuti energi suara mikrofon secara *real-time* lewat `AnalyserNode` (*Web Audio API*).
  - Kontrol: tombol Mulai / Selesai, penghitung durasi (`00:00`, pengingat halus di 90 detik), serta lencana sinyal suara langsung (intensitas suara & indikator tempo bicara).
  - Pratinjau transkrip langsung Bahasa Indonesia memakai `window.SpeechRecognition || window.webkitSpeechRecognition` (`lang = 'id-ID'`, `continuous = true`, `interimResults = true`). Pengguna bisa menyunting teks ringan sebelum menekan **Petakan Bebanku**.
  - **Penanganan Kompatibilitas Browser:** Jika browser tidak mendukung `SpeechRecognition` (mis. Firefox) atau izin mikrofon ditolak, tampilkan catatan halus dalam Bahasa Indonesia (bukan error merah menakutkan), langsung arahkan fokus ke editor **Ketik**, dan tetap tampilkan 3 Skenario Demo.
- **3 Skenario Demo 1-Klik:**
  1. *Deadline & Kepanitiaan (22.30)* — beban tinggi, tempo cepat, pemicu akademik + organisasi + kurang tidur.
  2. *Overthinking & Bandingkan Diri* — beban sedang-tinggi, pemicu perbandingan sosial & kecemasan masa depan.
  3. *Lelah Kerja Remote & Sulit Istirahat* — beban sedang, pemicu kelelahan layar & batas jam kerja kabur.
  - Mengklik salah satu tombol langsung mengisi transkrip realistis + metrik suara simulasi dan memproses analisisnya agar juri bisa merasakan seluruh alur hanya dalam 1 klik.

#### Tahap Output: Peta Beban Pikiran
Muncul mulus setelah analisis selesai (dan otomatis tersimpan ke riwayat lokal):
1. **Kartu Keamanan Krisis (Kondisional — Prioritas Tertinggi):**
   - Aktif secara deterministik setiap kali `isCrisis === true`.
   - Menggantikan kartu langkah mikro biasa dengan kartu dukungan yang hangat dan membumi, menampilkan kontak bantuan resmi Indonesia:
     - **Layanan Konseling Kemenkes / Healing119:** `119` (ekstensi 8) / `healing119.id`
     - **Into The Light Indonesia (Direktori Layanan Konseling):** `intothelightid.org/tentang-bunuh-diri/layanan-konseling`
     - **Layanan Darurat Nasional:** `112`
   - Mengajak pengguna menghubungi orang tepercaya atau konselor kampus/profesional, sambil tetap menyediakan akses ke latihan napas **Ruang Reda**.
2. **Kartu Ringkasan Beban (Lapisan Analitis Ringkas):**
   - Skor Beban (`0–100`) dengan indikator visual melingkar & tingkat beban: `Ringan` (0–34), `Sedang` (35–64), `Tinggi` (65–100).
   - Label emosi dominan (mis. *Kewalahan & Lelah Fisik*) serta 1–4 tag pemicu terstruktur (`#Deadline`, `#KurangTidur`, `#Organisasi`, `#Overthinking`, `#LayarBerlebih`, `#TekananSosial`, `#Finansial`, `#Lainnya`).
   - Catatan sinyal suara bila sesi direkam pakai mikrofon atau demo suara (mis. *"Tempo bicara cepat (~158 kata/menit) & minim jeda — ikut menaikkan indikator ketegangan"*), disertai rincian metrik tempo/jeda/energi yang rapi.
   - Lencana sumber analisis yang transparan (`Analisis AI` atau `Analisis Lokal`) agar juri melihat langsung mekanisme hybrid bekerja.
3. **Pilah Kendali (*Control Triage*) + Interaksi "Lepaskan":**
   - Dua kolom berdampingan:
     - **Di Dalam Kendalimu** (2–3 poin konkret berdasarkan curhatan pengguna).
     - **Lepaskan Dulu** (2–3 hal di luar kendali saat ini). Setiap poin memiliki tombol **"Lepaskan"** (*symbolic release*) yang memudarkan kartu kekhawatiran secara halus dari layar dan menyimpan statusnya ke sesi.
4. **Langkah Mikro Adaptif (Maksimal 2 Aksi):**
   - Dibatasi ketat **1–2 aksi kecil yang realistis** (2–15 menit per aksi) lengkap dengan estimasi durasi dan kotak centang (*checkbox*) yang langsung tersimpan ke `localStorage`.
   - Adaptif terhadap tingkat beban: jika skor beban **≥ 75 (*Tinggi*)**, langkah mikro otomatis memprioritaskan *rem darurat & pemulihan* (memberi batas waktu, menutup layar, istirahat) alih-alih menyuruh kerja produktif tambahan.
5. **Satu Kalimat Penenang:**
   - Satu kalimat sudut pandang yang tenang dan membumi (bukan *toxic positivity*).
6. **Tombol Jeda Cepat & Lanjutan:**
   - Tombol utama saat beban ≥ 60 (tombol sekunder jika < 60): **Istirahat 60 Detik** → menuju `/tenang?session=<id>&autostart=1&pattern=<resep>&sound=<resep>` yang otomatis memakai **Resep Pemulihan Pribadi** pengguna (atau default `box` + `rain`) sehingga napas & suara langsung berjalan tanpa pilih menu lagi.
   - Tombol sekunder: **Mulai Sesi Baru** dan **Lihat Radar Burnout**.

### 5.3 Halaman 2: Ruang Reda — Relaksasi 60 Detik (`/tenang`)
- **Panduan Napas Interaktif:**
  - Dua pola pilihan: **Box Breathing (4-4-4-4)** (default, 4 siklus ≈ 64 detik) dan **Relaksasi 4-7-8** (3 siklus ≈ 57 detik).
  - Mendukung *auto-start* lewat parameter URL (`autostart=1`, `pattern`, `sound`, `session`) dari tombol Jeda Cepat maupun *Attention Fragmentation Guard*.
  - Menampilkan lencana **"Andalanmu"** pada pola/suara yang terbukti paling sering menghasilkan *"Lebih lega"* di **Resep Pemulihan Pribadi**.
  - Lingkaran cahaya yang mengembang/mengempis mulus sinkron dengan teks panduan (*Tarik napas*, *Tahan*, *Hembuskan*, *Tahan*), penghitung mundur, dan kontrol Mulai / Jeda / Ulang.
- **Suara Ambient Prosedural (100% Web Audio API):**
  - Disintesis langsung di browser tanpa mengunduh file MP3 eksternal (langsung menyala, nol beban jaringan):
    - *Hening* (default saat masuk manual)
    - *Hujan Lembut* (*pink noise* terfilter lembut)
    - *Laut Dalam* (*low-pass noise* bermodulasi LFO lambat seperti ombak tenang)
    - *Brown Noise* (dengung frekuensi rendah yang hangat)
  - Dilengkapi pengatur volume, transisi *fade-in/fade-out* halus, dan pembersihan node `AudioContext` otomatis saat berpindah halaman.
- **Check-In Singkat & Pencatatan Resep Pemulihan:**
  - Setelah satu putaran penuh selesai, muncul pilihan 1-ketuk (*"Lebih lega"* / *"Lumayan tenang"* / *"Ulangi 1 putaran"*). Hasilnya menyimpan pola napas + suara ambient + status lega ke sesi terkait (serta ke riwayat resep pemulihan lokal).

### 5.4 Halaman 3: Radar Burnout (`/radar`)
- **Banner Data Contoh (Kunjungan Pertama):**
  - Jika pengguna belum pernah memodifikasi penyimpanan, otomatis memuat 7 sesi realistis selama 7 hari terakhir (mis. lonjakan malam di Selasa/Kamis dengan `#Deadline` & `#KurangTidur`, lebih tenang di akhir pekan) yang ditandai `isDemo: true`.
  - Banner halus di atas: *"Menampilkan data contoh 7 hari agar pola langsung terlihat."* disertai tombol **Hapus Data Contoh** dan **Mulai Sesi Sendiri**.
- **4 Kartu Ringkasan Utama:**
  1. *Rata-Rata Beban (7 Hari)* + indikator tren (`Membaik` / `Stabil` / `Meningkat`).
  2. *Waktu Paling Rawan* (dihitung otomatis dari jam sesi: *Pagi / Siang / Sore / Malam*).
  3. *Pemicu Paling Sering* (tag teratas beserta jumlah kemunculan).
  4. *Pemulihan* (jumlah langkah mikro selesai + jumlah sesi napas selesai).
- **Visualisasi Ringan (Custom SVG — Tanpa Library Grafik Berat):**
  1. **Kurva Beban Kognitif:** Grafik area/garis SVG halus untuk skor beban (0–100) beserta garis referensi putus-putus `Zona Waspada (65)` dan tooltip interaktif.
  2. **Distribusi Pemicu:** Batang horizontal berperingkat menunjukkan persentase pemicu yang paling sering berulang.
  3. **Ringkasan Mingguan 3 Baris & Saran Ritme Pencegahan:** Rangkuman padat 3 baris dari data 7 hari (pemicu utama, jam paling rawan, dan 1 target kecil konkret untuk minggu depan) lengkap dengan tombol **"Salin Ringkasan"** ke clipboard.
  4. **Kartu Resep Pemulihan Pribadi:** Menampilkan kombinasi pola napas + suara ambient yang paling sering membuat pengguna merasa *"Lebih lega"* (termasuk per pemicu dominan bila tersedia) beserta tombol langsung coba ke `/tenang`.
- **Riwayat Sesi:**
  - Daftar kartu kronologis yang dapat dibuka untuk melihat waktu, skor beban, potongan curhatan, tag pemicu, status centang langkah mikro, dan tombol hapus per sesi.
- **Kartu Privasi & Kontrol Data:**
  - Penjelasan singkat arsitektur *local-first*.
  - Tombol: **Ekspor Data (JSON)**, **Muat Data Contoh**, dan **Hapus Semua Data** (dengan konfirmasi inline).

---

## 6. Arsitektur Teknis

### 6.1 Stack & Struktur Proyek
- **Framework:** Next.js (App Router) + React + TypeScript + Tailwind CSS.
- **Tipografi:** `Plus Jakarta Sans` (antarmuka & isi) + `Newsreader` (judul editorial tenang) via `next/font/google`.
- **Tanpa database eksternal maupun library autentikasi.**
- **Pemanggilan Gemini REST API langsung lewat `fetch`** (`gemini-2.5-flash`) di server route — menjaga ukuran bundle tetap kecil dan kode mudah dijelaskan ke juri.

```text
src/
├── app/
│   ├── layout.tsx              # Layout utama, font, tema laut dalam, kerangka navigasi
│   ├── page.tsx                # Halaman 1: Curhat (Studio Unload Suara)
│   ├── tenang/page.tsx         # Halaman 2: Ruang Reda (Relaksasi 60 Detik)
│   ├── radar/page.tsx          # Halaman 3: Radar Burnout (Analitik & Privasi)
│   └── api/
│       └── analyze/route.ts    # Endpoint POST hybrid (Crisis Guard -> Gemini -> Fallback Lokal)
├── components/
│   ├── AppNav.tsx              # Navigasi 3 tab, tombol Mode Layar Redup Cepat, & lencana privasi
│   ├── AttentionGuardBar.tsx   # Bar "Temani Kerja" (Page Visibility API + lonceng Web Audio)
│   ├── AudioOrb.tsx            # Canvas orb reaktif suara (mode diam, rekam, napas)
│   ├── MentalLoadResult.tsx    # Kartu hasil terstruktur, Pilah Kendali, Langkah Mikro, Kartu Krisis
│   ├── BreathingStudio.tsx     # Timer Box / 4-7-8 + kontrol suara ambient + auto-start resep
│   └── BurnoutCharts.tsx       # Grafik SVG ringan untuk tren beban & distribusi pemicu
└── lib/
    ├── types.ts                # Tipe data bersama & validator skema ketat
    ├── crisis-guard.ts         # Detektor krisis/self-harm Bahasa Indonesia + kontak bantuan resmi
    ├── local-analyzer.ts       # Mesin analisis beban kognitif & pilah kendali lokal Bahasa Indonesia
    ├── attention-guard.ts      # Logika murni skor fragmentasi pindah tab & ambang batas jeda
    ├── audio-engine.ts         # Pembaca sinyal mic Web Audio, suara ambient, & lonceng lembut
    ├── demo-data.ts            # 3 transkrip demo preset + 7 hari data contoh Radar
    └── storage.ts              # CRUD localStorage berversi, resep pemulihan pribadi, ekspor JSON
```

### 6.2 Kontrak Data Bersama (`AnalysisResult` & `UnloadSession`)
```ts
export interface AudioMetrics {
  durationSec: number;
  avgEnergy: number;      // 0..1 energi RMS ternormalisasi
  pauseRatio: number;     // 0..1 proporsi jeda hening
  estimatedWpm: number;   // perkiraan kata per menit
  paceLabel: 'lambat' | 'normal' | 'cepat';
}

export interface MicroStep {
  id: string;
  text: string;
  durationLabel: string;  // mis. "2 menit", "10 menit"
  done: boolean;
}

export interface AnalysisResult {
  isCrisis: boolean;
  loadScore: number;      // 0..100
  loadTier: 'ringan' | 'sedang' | 'tinggi';
  emotionLabel: string;
  summary: string;
  triggers: string[];     // 1..4 tag dari daftar pemicu terstruktur
  vocalNote?: string;     // catatan tempo/energi suara bila ada audioMetrics
  inControl: string[];    // 2..3 poin
  letGo: string[];        // 2..3 poin
  microSteps: MicroStep[]; // 0 (jika krisis) atau 1..2 aksi
  reframe: string;        // 1 kalimat penenang
  source: 'ai' | 'local';
}

export type BreathingPattern = 'box' | '478';
export type AmbientSound = 'none' | 'rain' | 'ocean' | 'brown';

export interface RecoveryRecord {
  id: string;
  createdAt: string;
  sessionId?: string;
  triggers: string[];
  pattern: BreathingPattern;
  sound: AmbientSound;
  outcome: 'lebih_lega' | 'lumayan_tenang';
}

export interface UnloadSession {
  id: string;
  createdAt: string;      // ISO timestamp
  inputMode: 'voice' | 'text' | 'demo';
  transcript: string;
  audioMetrics?: AudioMetrics;
  analysis: AnalysisResult;
  breathingCompleted: boolean;
  recoveryNote?: 'lebih_lega' | 'lumayan_tenang';
  releasedLetGo?: number[];
  isDemo?: boolean;
}
```

### 6.3 Alur Analisis Hybrid (`POST /api/analyze`)
1. Validasi input (`transcript` di-trim, panjang 10–3000 karakter; `audioMetrics` opsional & disanitasi). Jika terlalu pendek/tidak valid, kembalikan HTTP `400` dengan pesan Bahasa Indonesia yang jelas.
2. Jalankan `detectCrisis(transcript)` secara lokal terlebih dahulu. Jika terdeteksi sinyal krisis, langsung kembalikan HTTP `200` dengan `isCrisis: true`, skor beban tinggi, kontak bantuan resmi, dan `source: 'local'` (keputusan keselamatan krisis tidak pernah diserahkan pada LLM).
3. Jika `process.env.GEMINI_API_KEY` tersedia dan tidak melewati batas *rate limit*:
   - Panggil Gemini REST API (`gemini-2.5-flash`) dengan `AbortSignal.timeout(6000)`, instruksi sistem ketat Bahasa Indonesia, dan `responseMimeType: "application/json"`.
   - Validasi & bersihkan output dengan `normalizeAnalysisResult()` (kunci `loadScore` 0–100, batasi `microSteps` maks. 2, pastikan `inControl`/`letGo` terisi, rapikan tag pemicu).
   - Kembalikan HTTP `200` dengan `source: 'ai'`.
4. Jika API key kosong, timeout, gagal/limit, atau JSON tidak valid:
   - Jalankan `analyzeLocally(transcript, audioMetrics)` dan kembalikan HTTP `200` dengan `source: 'local'`.
5. Ketahanan di sisi browser: jika pemanggilan `/api/analyze` gagal karena jaringan offline, browser langsung menjalankan `analyzeLocally()` lokal sehingga pengguna tetap memperoleh hasil lengkap tanpa error.

### 6.4 Batas Keamanan & Privasi
- `GEMINI_API_KEY` hanya dibaca di server (`src/app/api/analyze/route.ts`) dan tidak pernah terekspos ke browser.
- Tidak ada penyimpanan maupun pencatatan (*logging*) transkrip curhatan pengguna di server.
- Batas panjang input 3000 karakter + *rate limit* ringan per IP di memori server (mis. 20 permintaan/menit, bila melewati otomatis dialihkan mulus ke analisis lokal) untuk menjaga kuota API gratis saat penjurian.
- Seluruh teks dirender aman lewat React (tanpa `dangerouslySetInnerHTML`).

### 6.5 Verifikasi & Pengujian Otomatis
- Unit test ringan untuk logika inti:
  - `crisis-guard.ts`: mendeteksi frasa krisis Bahasa Indonesia tanpa salah deteksi pada keluhan stres sehari-hari seperti *"capek banget nugas"*.
  - `local-analyzer.ts`: selalu menghasilkan skema valid, skor `0–100`, tag pemicu tepat, dan maksimal 2 langkah mikro.
  - `normalizeAnalysisResult`: menormalkan skor di luar rentang, memotong array berlebih, dan menolak payload AI rusak dengan aman.
- Verifikasi build (`npm run build`) serta pengujian manual di browser (desktop & mobile) untuk mode suara, mode ketik, 3 skenario demo, suara ambient napas, dan fallback tanpa API key.

---

## 7. Arah Visual *(Keputusan Perancang — bisa diubah)*

- **Tema:** Palet malam laut dalam yang tenang (*deep-ocean twilight*) — selaras halus dengan *"Champions of the Deep"* tanpa gambar kartun laut yang kekanak-kanakan.
  - Latar dasar: `#07111A` (*deep abyssal slate*) dengan pendaran atmosfer lembut.
  - Permukaan kartu: `#0E1C29` dengan garis tepi tipis `rgba(148, 197, 224, 0.12)`.
  - Aksen utama (tenang/aksi): *Bioluminescent teal* `#2DD4BF` / biru langit lembut `#38BDF8`.
  - Warna semantik beban: Teal (`Ringan`), Kuning Hangat `#F59E0B` (`Sedang`), Koral Lembut `#FB7185` (`Tinggi`).
  - Teks: `#EEF5FA` (utama) dan `#94A9BC` (sekunder), kontras tinggi ramah baca (WCAG AA+).
- **Gerakan (*Motion*):** Lembut dan menenangkan — napas orb lambat, riak reaktif suara halus, transisi masuk ringan; menghormati pengaturan `prefers-reduced-motion`.

---

## 8. Hal yang Diserahkan ke Tahap Implementasi

- Detail jarak Tailwind, struktur prop komponen, dan rumus gambar kanvas *AudioOrb*.
- Kalimat lengkap 3 skenario demo Bahasa Indonesia dan 7 hari data contoh Radar Burnout (harus terasa dekat dengan keseharian mahasiswa/pekerja Indonesia).
- Pilihan test runner ringan (`node --test` atau `vitest`).
- Konfigurasi deploy Vercel serta panduan `README.md` untuk pengumpulan repository GitHub.

### Keputusan yang Sudah Diambil (Bebas Kamu Ubah Sebelum Disetujui)
1. **Nama kerja aplikasi:** **Reda** (*"Redakan isi kepala dalam 60 detik"*).
2. **Navigasi 3 halaman tanpa login:** `Curhat` (`/`), `Ruang Reda 60d` (`/tenang`), dan `Radar Burnout` (`/radar`).
3. **Model & integrasi AI:** `gemini-2.5-flash` via REST `fetch` di server (timeout 6 detik + fallback lokal otomatis + *rate limit* ringan).
4. **Suara ambient:** Sintesis prosedural *Web Audio API* (langsung nyala tanpa file MP3).
5. **Data contoh awal:** 7 hari data contoh berlabel jelas di Radar Burnout yang bisa dihapus 1-klik.
