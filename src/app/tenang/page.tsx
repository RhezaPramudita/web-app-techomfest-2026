import { Suspense } from 'react';
import BreathingStudio from '@/components/BreathingStudio';

function BreathingFallback() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="rounded-3xl border border-[rgba(148,197,224,0.12)] bg-[#0E1C29]/80 p-8 text-center text-sm text-[#94A9BC]">
        Menyiapkan Ruang Reda...
      </div>
    </div>
  );
}

export default function TenangPage() {
  return (
    <main className="min-h-[calc(100vh-4rem)]">
      <Suspense fallback={<BreathingFallback />}>
        <BreathingStudio />
      </Suspense>
    </main>
  );
}
