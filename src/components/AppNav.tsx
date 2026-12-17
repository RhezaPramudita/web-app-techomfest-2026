'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CRISIS_RESOURCES } from '@/lib/crisis-guard';
import OceanBackdrop from '@/components/OceanBackdrop';

const NAV_ITEMS = [
  { href: '/', label: 'Curhat' },
  { href: '/tenang', label: 'Ruang Reda' },
  { href: '/radar', label: 'Radar Burnout' },
] as const;

export default function AppNav() {
  const pathname = usePathname();
  const [dimOpen, setDimOpen] = useState(false);
  const [showContacts, setShowContacts] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onOpenDim = () => {
      setDimOpen(true);
      setShowContacts(false);
    };
    window.addEventListener('reda:open-dim-mode', onOpenDim);
    return () => window.removeEventListener('reda:open-dim-mode', onOpenDim);
  }, []);

  useEffect(() => {
    if (!dimOpen) return undefined;

    closeBtnRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDimOpen(false);
        setShowContacts(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [dimOpen]);

  const handleCloseDim = () => {
    setDimOpen(false);
    setShowContacts(false);
    triggerRef.current?.focus();
  };

  return (
    <>
      <header className="relative z-20 mx-auto w-full max-w-[1380px] px-4 pt-4 pb-2 sm:px-6 lg:px-10">
        <div className="flex items-center justify-between gap-3">
          {/* Brand Pill */}
          <Link
            href="/"
            className="chip-raised inline-flex min-h-[44px] items-center gap-2.5 rounded-full px-3 pr-4.5 py-1.5"
            aria-label="Reda, kembali ke Studio Curhat"
          >
            <svg
              width="26"
              height="26"
              viewBox="0 0 26 26"
              fill="none"
              aria-hidden="true"
            >
              <rect width="26" height="26" rx="13" fill="#0A2947" />
              <path
                d="M5.5 11.5C7.5 9.2 9.8 9.2 11.8 11.5C13.8 13.8 16.2 13.8 18.2 11.5C19.2 10.4 20 10 20.8 10.4"
                stroke="#9FD8F0"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M5.5 16.2C7.5 13.9 9.8 13.9 11.8 16.2C13.8 18.5 16.2 18.5 18.2 16.2C19.2 15.1 20 14.7 20.8 15.1"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <span className="font-display text-lg font-bold tracking-tight text-[#0A2239]">
              Reda
            </span>
          </Link>

          {/* Desktop Center Glass Nav Dock */}
          <nav
            aria-label="Navigasi utama"
            className="chip-raised hidden items-center gap-1 rounded-full p-1.5 md:inline-flex"
          >
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-[38px] items-center rounded-full px-5 py-2 text-sm font-medium transition ${
                    active
                      ? 'btn-embossed-navy text-white'
                      : 'text-[#47627A] hover:bg-[#E9F2F8]/80 hover:text-[#0A2239]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Controls: Privacy Chip + Mode Redup */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-[#B6E5DF] bg-[#E2F5F3]/90 px-3.5 py-2 text-xs font-medium text-[#146C65] shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)] sm:inline-flex">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 3L5 6v6c0 4.5 3 8.2 7 9 4-.8 7-4.5 7-9V6l-7-3z"
                  stroke="#146C65"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
              100% Lokal
            </span>

            <button
              ref={triggerRef}
              type="button"
              onClick={() => setDimOpen(true)}
              className="btn-embossed-navy inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-white"
              aria-haspopup="dialog"
              aria-expanded={dimOpen}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5Z"
                  stroke="#9FD8F0"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Redup</span>
            </button>
          </div>
        </div>

        {/* Dedicated Mobile Primary Navigation Row (44px tap targets, no squeezed row) */}
        <nav
          aria-label="Navigasi seluler"
          className="chip-raised mt-2.5 grid grid-cols-3 gap-1 rounded-2xl p-1 md:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-[44px] items-center justify-center rounded-xl px-2 py-2 text-center text-xs font-semibold transition ${
                  active
                    ? 'btn-embossed-navy text-white'
                    : 'text-[#47627A] hover:bg-[#E9F2F8] hover:text-[#0A2239]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Overlay Mode Layar Redup Cepat (#06111B low-glare abyssal ocean) */}
      {dimOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dim-mode-title"
          className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto bg-[#06111B] px-5 py-6 text-[#F4F8FB] sm:px-10 sm:py-8"
        >
          <OceanBackdrop variant="dark" />

          <div className="relative z-10 mx-auto flex w-full max-w-4xl items-center justify-between gap-4">
            <span className="text-xs font-medium text-[#BBD9EC]">
              Reda · Mode Layar Redup Cepat
            </span>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={handleCloseDim}
              className="glass-card-dark inline-flex min-h-[44px] items-center rounded-full px-5 py-2 text-sm font-medium text-[#BBD9EC] transition hover:text-white"
            >
              Tutup (Esc)
            </button>
          </div>

          <div className="relative z-10 mx-auto my-auto flex w-full max-w-2xl flex-col items-center py-8 text-center">
            <img
              src="/mascots/turi.svg"
              alt="Turi si Penyu menemani jeda layar redup"
              width={86}
              height={86}
              className="animate-bob mb-4 opacity-80"
            />
            <h2
              id="dim-mode-title"
              className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl"
            >
              Layar diredupkan. Ambil jeda sebentar.
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#BBD9EC] sm:text-base">
              Tampilan terang disembunyikan sementara untuk mengurangi silau mata dan rangsangan visual.
            </p>

            <div className="mt-8 w-full space-y-4 text-left">
              <Link
                href="/tenang?autostart=1"
                onClick={() => setDimOpen(false)}
                className="glass-card-dark flex min-h-[84px] w-full items-center justify-between gap-4 rounded-3xl px-6 py-5 transition hover:border-[#9FD8F0]/45"
              >
                <div className="space-y-1">
                  <p className="font-display text-lg font-semibold text-[#A7F3D0]">
                    Napas 60 Detik Sekarang
                  </p>
                  <p className="text-xs leading-relaxed text-[#BBD9EC]">
                    Langsung buka Ruang Reda dengan Box Breathing dan suara hujan lembut.
                  </p>
                </div>
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path
                    d="M5 12h14M13 6l6 6-6 6"
                    stroke="#A7F3D0"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Link>

              <div className="glass-card-dark rounded-3xl px-6 py-5">
                <button
                  type="button"
                  onClick={() => setShowContacts((prev) => !prev)}
                  aria-expanded={showContacts}
                  className="flex min-h-[44px] w-full items-center justify-between gap-4 text-left"
                >
                  <div className="space-y-1">
                    <p className="font-display text-lg font-semibold text-[#9FD8F0]">
                      Kontak Bantuan (119 / 112)
                    </p>
                    <p className="text-xs leading-relaxed text-[#BBD9EC]">
                      {showContacts
                        ? 'Layanan konseling resmi dan darurat Indonesia:'
                        : 'Ketuk untuk membuka daftar layanan konseling resmi Indonesia.'}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-white/15 px-3 py-1 text-xs font-medium text-[#9FD8F0]">
                    {showContacts ? 'Sembunyikan' : 'Buka'}
                  </span>
                </button>

                {showContacts && (
                  <ul className="mt-4 space-y-3 border-t border-white/10 pt-4">
                    {CRISIS_RESOURCES.map((res) => (
                      <li
                        key={res.name}
                        className="flex flex-wrap items-center justify-between gap-2 text-sm"
                      >
                        <div>
                          <p className="font-medium text-white">{res.name}</p>
                          <p className="text-xs text-[#BBD9EC]">{res.note}</p>
                        </div>
                        {res.href ? (
                          <a
                            href={res.href}
                            target={res.href.startsWith('http') ? '_blank' : undefined}
                            rel={
                              res.href.startsWith('http')
                                ? 'noopener noreferrer'
                                : undefined
                            }
                            className="inline-flex min-h-[38px] items-center rounded-full border border-[#9FD8F0]/40 bg-[#143A5E] px-3.5 py-1.5 text-xs font-semibold text-[#9FD8F0] transition hover:bg-[#1B4D7A]"
                          >
                            {res.contact}
                          </a>
                        ) : (
                          <span className="text-xs font-semibold text-[#9FD8F0]">
                            {res.contact}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          <p className="relative z-10 text-center text-xs text-[#BBD9EC]/80">
            Tekan tombol Esc di keyboard kapan saja untuk kembali ke tampilan terang.
          </p>
        </div>
      )}
    </>
  );
}
