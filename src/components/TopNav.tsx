'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Sparkles,
  BookOpen,
  CreditCard,
  Coins,
  ArrowRight,
  Globe,
  ChevronDown,
  Check,
  User as UserIcon,
  LogOut,
  Receipt,
  FolderHeart,
} from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';
import { SUPPORTED_LOCALES } from '@/lib/i18n/locale';
import { getExtraMessages } from '@/lib/i18n/ui-extra';
import { getSprint2Messages } from '@/lib/studio/sprint2-i18n';
import { signOut } from '@/lib/auth/client';
import { TaskCenterBell } from './TaskCenterBell';

export type NavUserSummary = {
  authenticated: boolean;
  name?: string;
  email?: string;
  isAdmin?: boolean;
  balance?: number;
  planName?: string | null;
};

export function TopNav({ user }: { user?: NavUserSummary | null }) {
  const pathname = usePathname() || '/';
  const { locale, t, setLocale } = useLocale();
  const languages = pathname === '/admin' || pathname.startsWith('/admin/')
    ? SUPPORTED_LOCALES.filter(({ code }) => code === 'zh' || code === 'en')
    : SUPPORTED_LOCALES;
  const acc = getExtraMessages(locale).account;
  const s2 = getSprint2Messages(locale);
  const [langOpen, setLangOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [liveBalance, setLiveBalance] = useState<number | undefined>(user?.balance);
  const langRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLiveBalance(user?.balance);
  }, [user?.balance]);

  useEffect(() => {
    if (!user?.authenticated) return;
    const refreshBalance = () => {
      fetch('/api/billing', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (typeof d?.balance === 'number') setLiveBalance(d.balance);
        })
        .catch(() => {});
    };
    window.addEventListener('aiiv:credits-updated', refreshBalance);
    return () => window.removeEventListener('aiiv:credits-updated', refreshBalance);
  }, [user?.authenticated]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (langRef.current && !langRef.current.contains(target)) {
        setLangOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(target)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const currentLang =
    SUPPORTED_LOCALES.find((l) => l.code === locale) || SUPPORTED_LOCALES[0];

  const items = [
    {
      href: '/studio',
      label: t.nav.studio,
      icon: Sparkles,
      match: (p: string) => p.startsWith('/studio'),
    },
    {
      href: '/assets',
      label: s2.navAssets,
      icon: FolderHeart,
      match: (p: string) => p.startsWith('/assets'),
    },
    {
      href: '/playbooks',
      label: t.nav.playbooks,
      icon: BookOpen,
      match: (p: string) => p.startsWith('/playbooks'),
    },
    {
      href: '/pricing',
      label: t.nav.pricing,
      icon: CreditCard,
      match: (p: string) => p.startsWith('/pricing'),
    },
  ];

  const userInitial = (user?.name || user?.email || 'U').trim().charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-[#E7E4DC] bg-[#F9F8F4]/92 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1520px] items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#141413] text-[#FACC15]">
            <svg
              viewBox="0 0 24 24"
              className="h-4.5 w-4.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path
                d="M5 18.5C11.5 18.5 17.5 13 18.8 5.5"
                strokeLinecap="round"
              />
              <circle cx="18.8" cy="5.5" r="2" fill="currentColor" stroke="none" />
            </svg>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-display text-sm font-bold tracking-tight text-[#141413]">
              AIImageVideo
            </span>
            <span className="rounded-md bg-[#FEF08A] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#141413]">
              V3
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1 rounded-xl border border-[#E7E4DC] bg-white p-1">
          {items.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#141413] text-white'
                    : 'text-[#5E5A51] hover:bg-[#F5F3ED] hover:text-[#141413]'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#FACC15]' : ''}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {/* Language dropdown */}
          <div ref={langRef} className="relative">
            <button
              type="button"
              onClick={() => setLangOpen((v) => !v)}
              aria-label="Select language"
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#E7E4DC] bg-white px-2.5 text-[11.5px] font-bold text-[#141413] hover:border-[#141413]"
            >
              <Globe className="h-3.5 w-3.5 text-[#CA8A04]" />
              <span>{currentLang.short}</span>
              <ChevronDown className="h-3 w-3 text-[#6E6A60]" />
            </button>

            {langOpen && (
              <div className="absolute right-0 mt-1.5 w-40 overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white p-1.5 shadow-xl">
                {languages.map((item) => {
                  const active = item.code === locale;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => {
                        setLocale(item.code);
                        setLangOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'bg-[#141413] text-[#FACC15]'
                          : 'text-[#3D3A33] hover:bg-[#F5F3ED]'
                      }`}
                    >
                      <span>{item.native}</span>
                      {active && <Check className="h-3.5 w-3.5" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {user?.authenticated ? (
            <div className="flex items-center gap-1.5">
              <TaskCenterBell authenticated={true} />
              <Link
                href="/settings/billing?tab=usage"
                title={acc.usageMenu}
                className="inline-flex h-8 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl border border-[#E7E4DC] bg-white px-2.5 text-xs font-semibold text-[#141413] transition hover:border-[#141413]"
              >
                <Coins className="h-3.5 w-3.5 text-[#CA8A04]" />
                <span className="font-mono">
                  {(liveBalance ?? user.balance ?? 0).toLocaleString()}
                </span>
                {user.planName && (
                  <span className="hidden rounded-md bg-[#FEF9E7] px-1.5 py-0.5 text-[10px] font-bold text-[#9A6700] sm:inline">
                    {user.planName}
                  </span>
                )}
              </Link>

              {/* Self-Service Account Dropdown */}
              <div ref={accountRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen((v) => !v);
                    setLangOpen(false);
                  }}
                  aria-label="Account menu"
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#E7E4DC] bg-white pl-1 pr-2 text-xs font-semibold text-[#141413] transition hover:border-[#141413]"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#141413] font-mono text-[11px] font-bold text-[#FACC15]">
                    {userInitial}
                  </span>
                  <ChevronDown className="h-3 w-3 text-[#6E6A60]" />
                </button>

                {accountOpen && (
                  <div className="absolute right-0 mt-1.5 w-60 overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white p-1.5 shadow-xl">
                    <div className="border-b border-[#F1EFE8] px-3 py-2.5">
                      <div className="truncate text-xs font-bold text-[#141413]">
                        {user.name || acc.creatorFallback}
                      </div>
                      <div className="truncate text-[11px] text-[#7A756A]">
                        {user.email}
                      </div>
                    </div>

                    <div className="py-1">
                      <Link
                        href="/settings/billing?tab=profile"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#3D3A33] hover:bg-[#F5F3ED] hover:text-[#141413]"
                      >
                        <UserIcon className="h-3.5 w-3.5 text-[#7A756A]" />
                        <span>{acc.profileMenu}</span>
                      </Link>
                      <Link
                        href="/settings/billing?tab=billing"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#3D3A33] hover:bg-[#F5F3ED] hover:text-[#141413]"
                      >
                        <CreditCard className="h-3.5 w-3.5 text-[#7A756A]" />
                        <span>{acc.billingMenu}</span>
                      </Link>
                      <Link
                        href="/settings/billing?tab=usage"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#3D3A33] hover:bg-[#F5F3ED] hover:text-[#141413]"
                      >
                        <Receipt className="h-3.5 w-3.5 text-[#7A756A]" />
                        <span>{acc.usageMenu}</span>
                      </Link>
                    </div>

                    <div className="border-t border-[#F1EFE8] pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          setAccountOpen(false);
                          await signOut();
                          window.location.href = '/';
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>{acc.signOut}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <Link
                href="/sign-in"
                className="hidden sm:inline-flex shrink-0 whitespace-nowrap items-center rounded-xl border border-[#E7E4DC] bg-white px-3 py-1.5 text-xs font-semibold text-[#141413] hover:border-[#141413]"
              >
                {t.nav.signIn}
              </Link>
              <Link
                href="/studio"
                className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl bg-[#141413] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2A2A26]"
              >
                <span>{t.nav.startFree}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#FACC15]" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
