'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  Database,
  Users,
  CreditCard,
  Image as ImageIcon,
  Settings,
  ShieldCheck,
  ArrowLeft,
  Activity,
  Sparkles,
} from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';
import { TopNav, type NavUserSummary } from '@/components/TopNav';

export function AdminShell({
  user,
  isLocalBypass,
  children,
}: {
  user: NavUserSummary;
  isLocalBypass: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || '/admin';
  const { t } = useLocale();

  const navItems = [
    {
      href: '/admin',
      label: t.admin.overview,
      icon: LayoutDashboard,
      exact: true,
    },
    {
      href: '/admin/telemetry',
      label: t.admin.telemetry,
      icon: Activity,
    },
    {
      href: '/admin/analytics',
      label: t.admin.analytics,
      icon: Sparkles,
    },
    {
      href: '/admin/playbooks',
      label: t.admin.playbooks,
      icon: BookOpen,
    },
    {
      href: '/admin/kb',
      label: t.admin.kb,
      icon: Database,
    },
    {
      href: '/admin/users',
      label: t.admin.users,
      icon: Users,
    },
    {
      href: '/admin/billing',
      label: t.admin.billing,
      icon: CreditCard,
    },
    {
      href: '/admin/tasks',
      label: t.admin.tasks,
      icon: ImageIcon,
    },
    {
      href: '/admin/settings',
      label: t.admin.settings,
      icon: Settings,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F9F8F4]">
      <TopNav user={user} />

      <div className="mx-auto flex max-w-[1520px] flex-col lg:flex-row">
        {/* Left Sidebar */}
        <aside className="shrink-0 border-b border-[#E7E4DC] bg-white lg:min-h-[calc(100vh-3.5rem)] lg:w-64 lg:border-b-0 lg:border-r">
          <div className="sticky top-14 p-4">
            <div className="mb-4 rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] p-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#141413]">
                <ShieldCheck className="h-4 w-4 text-[#CA8A04]" />
                <span>{t.admin.consoleTitle}</span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#666259]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isLocalBypass ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                />
                <span>
                  {isLocalBypass ? t.admin.localMode : t.admin.verified}
                </span>
              </div>
            </div>

            <nav className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    className={`inline-flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-[#141413] text-white'
                        : 'text-[#5C584F] hover:bg-[#F5F3ED] hover:text-[#141413]'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-[#FACC15]' : 'text-[#7A756A]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="mt-5 hidden border-t border-[#EFECE4] pt-4 lg:block">
              <Link
                href="/studio"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] px-3 py-2 text-xs font-semibold text-[#141413] hover:border-[#141413]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {t.admin.backStudio}
              </Link>
            </div>
          </div>
        </aside>

        {/* Main Admin Content */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
