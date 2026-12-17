import type { Metadata } from 'next';
import { Bricolage_Grotesque, DM_Sans, Fraunces } from 'next/font/google';
import AppNav from '@/components/AppNav';
import AttentionGuardBar from '@/components/AttentionGuardBar';
import OceanBackdrop from '@/components/OceanBackdrop';
import './globals.css';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-bricolage',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '600'],
  style: ['normal', 'italic'],
  variable: '--font-fraunces',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Reda: Redakan Isi Kepala dalam 60 Detik',
  description:
    'Pendamping voice-first untuk meredakan beban pikiran, menjaga fokus tab, latihan napas 60 detik, dan memantau pola burnout secara privat di browser.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      className={`${bricolage.variable} ${dmSans.variable} ${fraunces.variable}`}
    >
      <body className="relative flex min-h-dvh flex-col bg-[#F4F8FB] text-[#0A2239] antialiased">
        <OceanBackdrop variant="light" />

        <AppNav />
        <AttentionGuardBar />

        <div className="relative z-10 flex-1">{children}</div>

        <footer className="relative z-10 mx-auto mt-auto w-full max-w-[1380px] px-4 py-5 sm:px-6 lg:px-10">
          <div className="flex flex-col items-start justify-between gap-2 text-xs text-[#47627A] sm:flex-row sm:items-center">
            <p>
              Reda bukan alat diagnosis atau pengganti tenaga profesional medis. Seluruh catatan disimpan lokal di browser ini.
            </p>
            <p className="font-medium text-[#0A2239]">
              Bantuan krisis resmi: 119 ext. 8 (Healing119) · 112
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
