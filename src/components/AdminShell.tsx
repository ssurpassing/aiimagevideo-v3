'use client';

import { getHtmlLang } from '@/lib/i18n/locale';
import React from 'react';
import { opsText } from '@/lib/i18n/ui-extra';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  LayoutDashboard,
  MessagesSquare,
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
  Bell,
  Cpu,
  HardDrive,
  ChartNoAxesCombined,
  ListChecks,
  FileText,
  ScrollText,
  Search,
  Wallet,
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
  const { t, locale } = useLocale();
  const params = useSearchParams();
  const current = pathname === '/admin' ? params.get('view') || 'overview' : pathname.slice(7);
  const groups = [
    ['operations', ['overview', 'reports', 'snapshot']],
    ['system', ['health', 'models', 'queue', 'storage', 'telemetry', 'tasks']],
    ['audience', ['users', 'growth', 'creations', 'analytics']],
    ['money', ['finance', 'billing']],
    ['content', ['seo', 'playbooks', 'kb', 'settings', 'audit']],
  ] as const;
  const links: Record<string, [typeof Activity, string?]> = {
    overview: [LayoutDashboard],
    reports: [FileText],
    snapshot: [ChartNoAxesCombined, opsText(locale, 'legacy')],
    health: [Bell],
    models: [Cpu],
    queue: [ListChecks],
    storage: [HardDrive],
    telemetry: [Activity, t.admin.telemetry],
    tasks: [ImageIcon, t.admin.tasks],
    creations: [MessagesSquare, opsText(locale, 'creations')],
    growth: [ChartNoAxesCombined],
    users: [Users, opsText(locale, 'directory')],
    analytics: [Sparkles, t.admin.analytics],
    finance: [Wallet],
    billing: [CreditCard, t.admin.billing],
    seo: [Search],
    playbooks: [BookOpen, t.admin.playbooks],
    kb: [Database, t.admin.kb],
    settings: [Settings, t.admin.settings],
    audit: [ScrollText],
  };

  return (
    <div lang={getHtmlLang(locale)} className="min-h-screen bg-[#F9F8F4]">
      <TopNav user={user} />

      <div className="mx-auto flex max-w-[1520px] flex-col lg:flex-row">
        {/* Left Sidebar */}
        <aside className="shrink-0 border-b border-[#E7E4DC] bg-white lg:min-h-[calc(100vh-3.5rem)] lg:w-56 lg:border-b-0 lg:border-r">
          <div className="sticky top-14 p-3 lg:max-h-[calc(100vh-3.5rem)] lg:overflow-y-auto">
            <div className="mb-1 hidden lg:block rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] p-3">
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
                <span>{isLocalBypass ? t.admin.localMode : t.admin.verified}</span>
              </div>
            </div>

            <nav className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
              {groups.map(([title, items]) => (
                <div key={title} className="flex shrink-0 gap-1 lg:block">
                  <div className="hidden px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-widest text-stone-400 lg:block">
                    {opsText(locale, title)}
                  </div>
                  {items.map((key) => {
                    const [Icon, label] = links[key];
                    const active = current === key || (key === 'users' && current === 'user');
                    const href =
                      key === 'overview' ? '/admin' : label ? '/admin/' + key : '/admin?view=' + key;
                    return (
                      <Link
                        key={key}
                        href={href}
                        prefetch={false}
                        aria-current={active ? 'page' : undefined}
                        className={
                          'flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ' +
                          (active ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-amber-50')
                        }
                      >
                        <Icon size={15} className={active ? 'text-yellow-400' : 'text-stone-400'} />
                        {label || opsText(locale, key)}
                      </Link>
                    );
                  })}
                </div>
              ))}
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
