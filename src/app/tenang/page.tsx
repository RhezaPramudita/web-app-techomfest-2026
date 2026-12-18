import { Suspense } from 'react';
import BreathingStudio from '@/components/BreathingStudio';

function BreathingFallback() {
  return (
    <div className="mx-auto w-full max-w-[1380px] px-4 py-10 sm:px-6 lg:px-10">
      <div className="glass-card rounded-[28px] p-8 text-center text-sm text-[#47627A]">
        Menyiapkan Ruang Reda...
      </div>
    </div>
  );
}

export default function TenangPage() {
  return (
    <main className="flex min-h-[calc(100dvh-10rem)] flex-col justify-center">
      <Suspense fallback={<BreathingFallback />}>
        <BreathingStudio />
      </Suspense>
    </main>
  );
}
