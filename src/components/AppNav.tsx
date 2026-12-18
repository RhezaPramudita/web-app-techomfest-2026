'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ATTENTION_LIMITS,
  evaluateAttention,
  pruneSwitchTimestamps,
  sanitizeAttentionLimits,
  type AttentionLimits,
} from '@/lib/attention-guard';
import { playSoftChime, unlockAudioContext } from '@/lib/audio-engine';

const NAV_ITEMS = [
  { href: '/', label: 'Curhat' },
  { href: '/tenang', label: 'Ruang Reda' },
  { href: '/radar', label: 'Radar Burnout' },
] as const;

const THEME_STORAGE_KEY = 'reda_theme_v1';
const LIMITS_STORAGE_KEY = 'reda_attention_limits_v1';
const MINUTE_PRESETS = [25, 45, 60] as const;
const SWITCH_PRESETS = [8, 12, 20] as const;

function formatDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function AppNav() {
  const pathname = usePathname();

  // Dark mode state
  const [isDark, setIsDark] = useState(false);

  // Attention guard state
  const [isGuarding, setIsGuarding] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [limits, setLimits] = useState<AttentionLimits>(ATTENTION_LIMITS);
  const [minDraft, setMinDraft] = useState(String(ATTENTION_LIMITS.maxMinutes));
  const [switchDraft, setSwitchDraft] = useState(String(ATTENTION_LIMITS.maxSwitches));
  const [elapsedSec, setElapsedSec] = useState(0);
  const [switchTimestamps, setSwitchTimestamps] = useState<number[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const startedAtRef = useRef<number>(0);
  const originalTitleRef = useRef<string | null>(null);
  const chimedThisCycleRef = useRef(false);

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      const prefersDark =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldBeDark = savedTheme ? savedTheme === 'dark' : prefersDark;
      document.documentElement.classList.toggle('dark', shouldBeDark);
      setIsDark(shouldBeDark);
      window.dispatchEvent(new CustomEvent('reda:theme-change', { detail: { isDark: shouldBeDark } }));
    } catch {
      // Abaikan jika storage tidak tersedia
    }

    try {
      const saved = window.localStorage.getItem(LIMITS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<AttentionLimits>;
        const sanitized = sanitizeAttentionLimits(parsed);
        setLimits(sanitized);
        setMinDraft(String(sanitized.maxMinutes));
        setSwitchDraft(String(sanitized.maxSwitches));
      }
    } catch {
      // Abaikan jika storage tidak tersedia atau rusak
    }
  }, []);

  const handleToggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light');
    } catch {
      // Abaikan jika storage penuh
    }
    window.dispatchEvent(new CustomEvent('reda:theme-change', { detail: { isDark: nextDark } }));
  };

  const evaluation = useMemo(() => {
    if (!isGuarding) {
      return {
        recentSwitches: 0,
        fragmentationScore: 0,
        shouldIntervene: false,
      };
    }
    return evaluateAttention({
      elapsedSec,
      switchTimestamps,
      now: nowMs,
      limits,
    });
  }, [elapsedSec, isGuarding, limits, nowMs, switchTimestamps]);

  const restoreTitle = () => {
    if (typeof document !== 'undefined' && originalTitleRef.current !== null) {
      document.title = originalTitleRef.current;
      originalTitleRef.current = null;
    }
  };

  useEffect(() => {
    if (!isGuarding) return undefined;

    const syncClock = (current: number) => {
      setNowMs(current);
      if (startedAtRef.current > 0) {
        setElapsedSec(Math.max(0, Math.floor((current - startedAtRef.current) / 1000)));
      }
    };

    const interval = setInterval(() => {
      const current = Date.now();
      syncClock(current);
      setSwitchTimestamps((prev) => pruneSwitchTimestamps(prev, current));
    }, 1000);

    const handleVisibilityChange = () => {
      const current = Date.now();
      syncClock(current);
      if (document.visibilityState === 'hidden') {
        setSwitchTimestamps((prev) => [...pruneSwitchTimestamps(prev, current), current]);
      } else {
        setSwitchTimestamps((prev) => pruneSwitchTimestamps(prev, current));
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isGuarding]);

  useEffect(() => {
    if (!isGuarding || !evaluation.shouldIntervene) {
      restoreTitle();
      return;
    }

    if (typeof document !== 'undefined') {
      if (originalTitleRef.current === null) {
        originalTitleRef.current = document.title;
      }
      document.title = 'Waktunya jeda 60 detik | Reda';
    }

    if (!chimedThisCycleRef.current) {
      chimedThisCycleRef.current = true;
      void playSoftChime();
    }
  }, [evaluation.shouldIntervene, isGuarding]);

  useEffect(() => {
    return () => {
      restoreTitle();
    };
  }, []);

  const updateLimits = (patch: Partial<AttentionLimits>, syncDrafts = true) => {
    const next = sanitizeAttentionLimits({ ...limits, ...patch });
    setLimits(next);
    if (syncDrafts) {
      setMinDraft(String(next.maxMinutes));
      setSwitchDraft(String(next.maxSwitches));
    }
    try {
      window.localStorage.setItem(LIMITS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Abaikan jika storage penuh
    }
    chimedThisCycleRef.current = false;
  };

  const handleToggleGuard = async () => {
    if (isGuarding) {
      startedAtRef.current = 0;
      setIsGuarding(false);
      setElapsedSec(0);
      setSwitchTimestamps([]);
      chimedThisCycleRef.current = false;
      restoreTitle();
      return;
    }

    await unlockAudioContext();
    const current = Date.now();
    startedAtRef.current = current;
    setNowMs(current);
    setElapsedSec(0);
    setSwitchTimestamps([]);
    chimedThisCycleRef.current = false;
    setSettingsOpen(false);
    setIsGuarding(true);
  };

  const handleResetGuardCycle = () => {
    const current = Date.now();
    startedAtRef.current = current;
    setNowMs(current);
    setElapsedSec(0);
    setSwitchTimestamps([]);
    chimedThisCycleRef.current = false;
    restoreTitle();
  };

  return (
    <header className="relative z-20 w-full px-4 pt-4 pb-2 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        {/* Brand Pill */}
        <Link
          href="/"
          className="chip-raised inline-flex min-h-[44px] items-center gap-2.5 justify-self-start rounded-full px-3 pr-4.5 py-1.5"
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
          className="chip-raised hidden items-center gap-1 justify-self-center rounded-full p-1.5 lg:inline-flex"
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

        {/* Right Controls: Atur Batas + Temani Kerja + Dark Mode Toggle */}
        <div className="flex flex-wrap items-center justify-end gap-2 justify-self-end">
          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            aria-expanded={settingsOpen}
            className="chip-raised inline-flex min-h-[44px] items-center rounded-full px-3.5 py-2 text-xs font-semibold text-[#47627A] hover:text-[#0A2239] sm:px-4"
          >
            {settingsOpen ? 'Selesai' : 'Atur Batas'}
          </button>

          <button
            type="button"
            onClick={handleToggleGuard}
            title={
              isGuarding
                ? 'Klik untuk menghentikan Temani Kerja'
                : `Ingatkan jeda tiap ${limits.maxMinutes} mnt atau ${limits.maxSwitches}x pindah tab`
            }
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition sm:px-4 ${
              isGuarding
                ? 'border border-[#B6E5DF] bg-[#E2F5F3] text-[#146C65] hover:bg-[#D4F0EC]'
                : 'btn-embossed-sky text-[#0A2947]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                isGuarding ? 'animate-pulse bg-[#1FB5A3]' : 'bg-[#0A2947]'
              }`}
            />
            {isGuarding ? (
              <span className="tabular-nums">
                {formatDuration(elapsedSec)} · {evaluation.recentSwitches}/{limits.maxSwitches} tab
              </span>
            ) : (
              <span>Temani Kerja</span>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            className="btn-embossed-navy inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-white"
          >
            {isDark ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="4.5" stroke="#9FD8F0" strokeWidth="2" />
                <path
                  d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
                  stroke="#9FD8F0"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5Z"
                  stroke="#9FD8F0"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            <span>{isDark ? 'Terang' : 'Gelap'}</span>
          </button>
        </div>
      </div>

      {/* Dedicated Mobile/Tablet Primary Navigation Row */}
      <nav
        aria-label="Navigasi seluler"
        className="chip-raised mt-2.5 grid grid-cols-3 gap-1 rounded-2xl p-1 lg:hidden"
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

      {/* Collapsible Panel: Atur Batas Temani Kerja */}
      {settingsOpen && (
        <div className="glass-card ml-auto mt-3 grid max-w-2xl gap-4 rounded-3xl p-4 text-xs sm:grid-cols-2 sm:p-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="limit-minutes" className="font-semibold text-[#0A2239]">
                Batas durasi fokus nonstop (menit)
              </label>
              <input
                id="limit-minutes"
                type="number"
                min={1}
                max={180}
                value={minDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setMinDraft(val);
                  if (val.trim() !== '') {
                    const num = Number(val);
                    if (Number.isFinite(num) && num >= 1) {
                      updateLimits({ maxMinutes: num }, false);
                    }
                  }
                }}
                onBlur={() => {
                  const num = Number(minDraft);
                  if (minDraft.trim() !== '' && Number.isFinite(num)) {
                    updateLimits({ maxMinutes: num }, true);
                  } else {
                    setMinDraft(String(limits.maxMinutes));
                  }
                }}
                className="w-20 rounded-xl border border-[#CFE0EE] bg-[#F4F8FB] px-2.5 py-1.5 text-right font-semibold tabular-nums text-[#0A2239]"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MINUTE_PRESETS.map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => updateLimits({ maxMinutes: min })}
                  className={`rounded-full px-3 py-1 font-medium transition ${
                    limits.maxMinutes === min
                      ? 'btn-embossed-navy text-white'
                      : 'border border-[#CFE0EE] bg-[#F4F8FB] text-[#47627A] hover:text-[#0A2239]'
                  }`}
                >
                  {min} mnt
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="limit-switches" className="font-semibold text-[#0A2239]">
                Batas pindah tab (per 10 menit)
              </label>
              <input
                id="limit-switches"
                type="number"
                min={1}
                max={60}
                value={switchDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setSwitchDraft(val);
                  if (val.trim() !== '') {
                    const num = Number(val);
                    if (Number.isFinite(num) && num >= 1) {
                      updateLimits({ maxSwitches: num }, false);
                    }
                  }
                }}
                onBlur={() => {
                  const num = Number(switchDraft);
                  if (switchDraft.trim() !== '' && Number.isFinite(num)) {
                    updateLimits({ maxSwitches: num }, true);
                  } else {
                    setSwitchDraft(String(limits.maxSwitches));
                  }
                }}
                className="w-20 rounded-xl border border-[#CFE0EE] bg-[#F4F8FB] px-2.5 py-1.5 text-right font-semibold tabular-nums text-[#0A2239]"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SWITCH_PRESETS.map((sw) => (
                <button
                  key={sw}
                  type="button"
                  onClick={() => updateLimits({ maxSwitches: sw })}
                  className={`rounded-full px-3 py-1 font-medium transition ${
                    limits.maxSwitches === sw
                      ? 'btn-embossed-navy text-white'
                      : 'border border-[#CFE0EE] bg-[#F4F8FB] text-[#47627A] hover:text-[#0A2239]'
                  }`}
                >
                  {sw}x tab
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Break Intervention Banner (only visible when limit reached) */}
      {isGuarding && evaluation.shouldIntervene && (
        <div
          role="status"
          className="glass-card-coral mx-auto mt-3 flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-3xl px-5 py-3.5 text-xs"
        >
          <div className="space-y-0.5">
            <p className="font-display text-sm font-bold text-[#B44318]">
              Waktunya jeda 60 detik
            </p>
            <p className="text-[#0A2239]">
              {evaluation.reason === 'pindah_tab'
                ? `Perpindahan tab tercatat ${evaluation.recentSwitches} kali dalam 10 menit terakhir, sehingga fokusmu mulai terpecah.`
                : `Durasi fokus nonstop sudah mencapai ${limits.maxMinutes} menit. Lepaskan pandangan dari layar sejenak.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/tenang?autostart=1"
              onClick={handleResetGuardCycle}
              className="btn-embossed-navy inline-flex min-h-[40px] items-center rounded-full px-4 py-2 text-xs font-semibold text-white"
            >
              Istirahat 60 Detik →
            </Link>
            <button
              type="button"
              onClick={handleResetGuardCycle}
              className="chip-raised inline-flex min-h-[40px] items-center rounded-full px-3.5 py-2 text-xs font-medium text-[#47627A] hover:text-[#0A2239]"
            >
              Tutup &amp; Reset
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
