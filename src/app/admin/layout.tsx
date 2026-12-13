import { cookies } from 'next/headers';
import { ADMIN_LOCALE_COOKIE, adminLocale, getHtmlLang } from '@/lib/i18n/locale';
import { LocaleProvider } from '@/components/LocaleProvider';
import { opsText } from '@/lib/i18n/ui-extra';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import type { NavUserSummary } from '@/components/TopNav';
import { checkAdminAccess } from '@/lib/auth/admin-guard';
import { getUserCreditSummary } from '@/lib/billing/credits';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = adminLocale((await cookies()).get(ADMIN_LOCALE_COOKIE)?.value);
  const access = await checkAdminAccess();

  if (!access.allowed) {
    return (
      <div lang={getHtmlLang(locale)} className="flex min-h-screen items-center justify-center bg-[#F9F8F4] p-4">
        <div className="w-full max-w-md rounded-3xl border border-[#E7E4DC] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#141413]">
            {opsText(locale, 'adminOnly')}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#666259]">
            {opsText(locale, 'adminHint')}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              href="/sign-in"
              className="rounded-xl bg-[#141413] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#2A2A26]"
            >
              {opsText(locale, 'signIn')}
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-[#DFDCD2] bg-white px-4 py-2.5 text-xs font-semibold text-[#141413]"
            >
              {opsText(locale, 'home')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  let navUser: NavUserSummary = { authenticated: false };
  if (access.user) {
    const cs = await getUserCreditSummary(access.user.id).catch(() => ({
      balance: 0,
      activeSubscription: null,
    }));
    navUser = {
      authenticated: true,
      name: access.user.name,
      email: access.user.email,
      isAdmin: access.user.isAdmin,
      balance: cs.balance,
      planName: cs.activeSubscription?.planName || null,
    };
  }

  return (
    <LocaleProvider initialLocale={locale} admin>
      <AdminShell user={navUser} isLocalBypass={access.isLocalBypass}>
        {children}
      </AdminShell>
    </LocaleProvider>
  );
}
