import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Reda — Redakan Isi Kepala dalam 60 Detik',
  description: 'Pendamping voice-first untuk meredakan beban pikiran, menjaga fokus, dan memantau pola burnout secara privat di browser.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="bg-[#07111A] text-[#EEF5FA] antialiased">{children}</body>
    </html>
  );
}
