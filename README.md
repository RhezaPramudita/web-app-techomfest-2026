# Reda — Redakan Isi Kepala dalam 60 Detik

Aplikasi web **voice-first mental unload**, sensor fragmentasi fokus *real-time*, relaksasi napas 60 detik, dan radar burnout untuk **Web Application Competition TECHCOMFEST 2027** (Sub-Tema 3: *Smart Lifestyle & Digital Wellbeing* · SDG 3).

## Fitur Utama
- **Studio Curhat Suara (`/`)**: Rekam curhat 15–90 detik (*Web Audio API* + *Web Speech API* `id-ID`) atau mode ketik cadangan.
- **Peta Beban Pikiran**: Skor beban kognitif (`0–100`), catatan tempo/jeda suara lokal, *Pilah Kendali* dengan interaksi **"Lepaskan"**, dan maks. 2 langkah mikro adaptif (prioritas rem darurat saat beban ≥ 75).
- **Crisis Safety Guard**: Deteksi deterministik lokal langsung di browser (dan lapis kedua di server) sebelum pemanggilan AI — transkrip krisis tidak dikirim ke luar perangkat dan langsung menampilkan kontak bantuan resmi Indonesia (`119` ext. 8 / *Healing119*, *Into The Light*, `112`).
- **Sensor Fokus "Temani Kerja"**: Pelacakan lokal durasi fokus nonstop & pindah tab (*Page Visibility API*) dengan batas yang dapat diatur sendiri (*Atur Batas*) serta pengingat jeda otomatis.
- **Ruang Reda (`/tenang`)**: Panduan napas *Box Breathing* (4-4-4-4) & 4-7-8 dengan suara ambient prosedural *Web Audio API* (*Hujan Lembut*, *Laut Dalam*, *Brown Noise*) + Resep Pemulihan Pribadi.
- **Radar Burnout (`/radar`)**: Kurva beban 7 hari, distribusi pemicu, Ringkasan Mingguan 3 Baris siap salin, serta kontrol privasi *local-first* (ekspor JSON & hapus semua data).
- **Mode Gelap & Terang**: Tema *Calm Ocean Glass* adaptif (terang dan *deep-ocean dark mode*) dengan dukungan aksesibilitas `prefers-reduced-motion`.

## Arsitektur Hybrid & Privasi
- **Monorepo Next.js App Router** (TypeScript + Tailwind CSS), tanpa login dan tanpa database eksternal.
- **Audio 100% lokal di browser** — tidak ada file suara yang diunggah atau disimpan ke server, dan transkrip krisis berhenti sepenuhnya di perangkat pengguna.
- **Endpoint `POST /api/analyze`** memvalidasi `Content-Type: application/json` dan batas payload 16 KB, memanggil `gemini-2.5-flash` (timeout 6 detik + *rate limit* per IP), dan otomatis beralih mulus ke **mesin analisis lokal Bahasa Indonesia** apabila `GEMINI_API_KEY` kosong, kuota habis, atau koneksi offline.

## Menjalankan Secara Lokal
```bash
npm install
cp .env.example .env.local   # opsional: isi GEMINI_API_KEY untuk mode Analisis AI
npm run dev                  # http://localhost:3000
```

## Pengujian & Build
```bash
npm test            # menjalankan seluruh unit test (node --test)
npm run typecheck   # verifikasi tipe TypeScript (tsc --noEmit)
npm run build       # build produksi Next.js
```

## Deploy ke Vercel
1. Hubungkan repository GitHub ini ke proyek baru di Vercel (Root Directory: `.`).
2. Tambahkan Environment Variable opsional `GEMINI_API_KEY` (jika dikosongkan, aplikasi tetap berjalan penuh memakai mesin analisis lokal).
3. Klik **Deploy**.

> **Catatan:** Reda bukan pengganti psikolog atau layanan medis profesional. Dalam kondisi darurat, hubungi **119 (ekstensi 8)** atau **112**.