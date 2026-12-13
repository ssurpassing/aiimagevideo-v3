'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Coins,
  CreditCard,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Receipt,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { TopNav } from '@/components/TopNav';
import { useLocale } from '@/components/LocaleProvider';
import { getExtraMessages } from '@/lib/i18n/ui-extra';
import { getV3ExtraI18n } from '@/lib/i18n/v3-i18n';
import { getHtmlLang } from '@/lib/i18n/locale';
import { signOut } from '@/lib/auth/client';

type TabId = 'profile' | 'billing' | 'usage';

type BillingPayload = {
  authenticated: boolean;
  user?: {
    id: string;
    name: string;
    email: string;
    image?: string | null;
    emailVerified?: boolean;
    createdAt?: string | null;
    providers?: string[];
  };
  balance: number;
  stats?: {
    totalGranted: number;
    totalConsumed: number;
    renderCount: number;
  };
  activeGrants?: Array<{
    id: string;
    scene: string;
    total: number;
    remaining: number;
    description: string | null;
    expiresAt: string | null;
    createdAt: string;
  }>;
  subscription: {
    planName: string | null;
    productName: string | null;
    status: string;
    amount: number | null;
    currency: string | null;
    interval: string | null;
    creditsAmount: number | null;
    currentPeriodEnd: string | null;
    paymentProvider: string;
  } | null;
  subscriptions?: Array<{
    id: string;
    subscriptionNo: string;
    planName: string | null;
    productName: string | null;
    status: string;
    amount: number | null;
    currency: string | null;
    interval: string | null;
    creditsAmount: number | null;
    currentPeriodEnd: string | null;
    paymentProvider: string;
    canceledAt: string | null;
    createdAt: string;
  }>;
  hasStripeCustomer?: boolean;
  transactions: Array<{
    id: string;
    transactionNo: string;
    transactionType: string;
    transactionScene: string | null;
    credits: string;
    description: string | null;
    createdAt: string;
  }>;
  recentTasks?: Array<{
    id: string;
    mediaType: string;
    model: string;
    status: string;
    costCredits: number;
    prompt: string;
    outputUrl: string | null;
    createdAt: string;
  }>;
};

function formatPrice(amount: number | null | undefined, currency: string | null | undefined) {
  if (!amount) return null;
  const cur = (currency || 'usd').toUpperCase();
  const dollars = (amount / 100).toFixed(amount % 100 === 0 ? 0 : 2);
  return cur === 'USD' ? `$${dollars}` : `${dollars} ${cur}`;
}

export default function AccountAndBillingPage() {
  const { locale } = useLocale();
  const extra = getExtraMessages(locale);
  const tx = extra.account;
  const crUnit = extra.studioUi.crUnit;
  const intervalMap = extra.pricing.intervalMap;
  const billingEnums = getV3ExtraI18n(locale).billingEnums;
  const htmlLang = getHtmlLang(locale);
  const labelEnum = (v?: string | null) =>
    v ? billingEnums[v] || billingEnums[v.toLowerCase()] || v : '—';

  const [tab, setTab] = useState<TabId>('usage');
  const [data, setData] = useState<BillingPayload | null>(null);
  const [loading, setLoading] = useState(true);

  // Profile editing state
  const [displayName, setDisplayName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);
  const [nameError, setNameError] = useState('');

  // Stripe portal state
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalError, setPortalError] = useState('');

  // Ledger filter
  const [txFilter, setTxFilter] = useState<'all' | 'consume' | 'grant'>('all');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('tab');
    if (t === 'profile' || t === 'billing' || t === 'usage') {
      setTab(t);
    }
  }, []);

  useEffect(() => {
    fetch('/api/billing')
      .then((r) => r.json())
      .then((payload: BillingPayload) => {
        setData(payload);
        if (payload.user?.name) {
          setDisplayName(payload.user.name);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const switchTab = (next: TabId) => {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', next);
    window.history.replaceState({}, '', url.toString());
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = displayName.trim();
    if (!clean) return;
    setSavingName(true);
    setNameError('');
    setNameSaved(false);
    try {
      const res = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: clean }),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Failed to update name');
      setData((prev) =>
        prev && prev.user ? { ...prev, user: { ...prev.user, name: clean } } : prev
      );
      setNameSaved(true);
      setTimeout(() => setNameSaved(false), 2500);
    } catch (err) {
      setNameError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSavingName(false);
    }
  };

  const handleOpenPortal = async () => {
    setPortalLoading(true);
    setPortalError('');
    try {
      const res = await fetch('/api/billing/portal', { method: 'POST' });
      const out = await res.json();
      if (!res.ok || !out.url) {
        throw new Error(out.error || 'No Stripe billing portal available yet');
      }
      window.location.href = out.url;
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Failed to open Stripe Portal');
    } finally {
      setPortalLoading(false);
    }
  };

  const filteredTransactions = useMemo(() => {
    const list = data?.transactions || [];
    if (txFilter === 'all') return list;
    return list.filter((tx) => tx.transactionType === txFilter);
  }, [data?.transactions, txFilter]);

  const tabs: Array<{ id: TabId; icon: typeof UserIcon; label: string }> = [
    { id: 'profile', icon: UserIcon, label: tx.tabProfile },
    { id: 'billing', icon: CreditCard, label: tx.tabBilling },
    { id: 'usage', icon: Receipt, label: tx.tabUsage },
  ];

  const userInitial = (data?.user?.name || data?.user?.email || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-[#F9F8F4]">
      <TopNav
        user={
          data?.authenticated
            ? {
                authenticated: true,
                name: data.user?.name,
                email: data.user?.email,
                balance: data.balance,
                planName: data.subscription?.planName,
              }
            : { authenticated: false }
        }
      />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#141413]">{tx.pageTitle}</h1>
            <p className="mt-1 text-xs text-[#666259]">{tx.pageSub}</p>
          </div>
          {data?.authenticated && (
            <div className="flex items-center gap-2">
              <Link
                href="/studio"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2A2A26]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#FACC15]" />
                <span>{tx.backStudio}</span>
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  window.location.href = '/';
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDCD2] bg-white px-3.5 py-2 text-xs font-semibold text-[#141413] hover:bg-[#F4F2EC]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{tx.signOut}</span>
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24 text-xs text-[#666259]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#CA8A04]" />
            {tx.loading}
          </div>
        ) : !data?.authenticated ? (
          <div className="mt-6 rounded-3xl border border-[#E7E4DC] bg-white p-10 text-center">
            <p className="text-sm font-bold text-[#141413]">{tx.signInPrompt}</p>
            <Link
              href="/sign-in?next=/settings/billing"
              className="mt-4 inline-flex rounded-xl bg-[#141413] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#2A2A26]"
            >
              {tx.signInNow}
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {/* Tab Navigation */}
            <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-[#E7E4DC] bg-white p-1">
              {tabs.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchTab(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                      active
                        ? 'bg-[#141413] text-[#FACC15] shadow-2xs'
                        : 'text-[#5C584F] hover:bg-[#F5F3ED] hover:text-[#141413]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* ================= TAB 1: PROFILE & IDENTITY ================= */}
            {tab === 'profile' && (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <section className="rounded-3xl border border-[#E7E4DC] bg-white p-6 lg:col-span-7">
                  <div className="flex items-center gap-4 border-b border-[#F1EFE8] pb-5">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#141413] font-display text-xl font-bold text-[#FACC15]">
                      {userInitial}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-base font-bold text-[#141413]">
                          {data.user?.name || tx.creatorFallback}
                        </h2>
                        {data.subscription?.planName && (
                          <span className="rounded-full border border-[#F3E1A0] bg-[#FEF9E7] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#9A6700]">
                            {data.subscription.planName}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#666259]">{data.user?.email}</p>
                    </div>
                  </div>

                  <form onSubmit={handleSaveName} className="mt-5 space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-[#141413]">
                        {tx.displayName}
                      </label>
                      <div className="mt-1.5 flex gap-2">
                        <input
                          type="text"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          maxLength={60}
                          className="flex-1 rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3.5 py-2 text-xs text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={savingName || !displayName.trim()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-4 py-2 text-xs font-bold text-white hover:bg-[#2A2A26] disabled:opacity-45"
                        >
                          {savingName ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : nameSaved ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : null}
                          <span>{nameSaved ? tx.saved : tx.saveName}</span>
                        </button>
                      </div>
                      {nameError && (
                        <p className="mt-1.5 text-[11px] font-medium text-rose-600">{nameError}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#141413]">
                        {tx.emailLabel}
                      </label>
                      <div className="mt-1.5 flex items-center justify-between rounded-xl border border-[#EFECE4] bg-[#FAF9F5] px-3.5 py-2.5 text-xs text-[#4E4A42]">
                        <span>{data.user?.email}</span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {data.user?.emailVerified ? tx.verified : tx.linked}
                        </span>
                      </div>
                    </div>
                  </form>
                </section>

                <section className="rounded-3xl border border-[#E7E4DC] bg-white p-6 lg:col-span-5">
                  <h3 className="text-sm font-bold text-[#141413]">{tx.identityTitle}</h3>
                  <dl className="mt-4 space-y-3 text-xs">
                    <div className="flex items-center justify-between border-b border-[#F4F2EC] pb-2.5">
                      <dt className="text-[#7A756A]">{tx.accountId}</dt>
                      <dd className="font-mono text-[11px] text-[#3D3A33]">
                        {data.user?.id.slice(0, 12)}…
                      </dd>
                    </div>
                    <div className="flex items-center justify-between border-b border-[#F4F2EC] pb-2.5">
                      <dt className="text-[#7A756A]">{tx.signInMethods}</dt>
                      <dd className="flex flex-wrap gap-1.5">
                        {(data.user?.providers && data.user.providers.length > 0
                          ? data.user.providers
                          : ['credential']
                        ).map((p) => (
                          <span
                            key={p}
                            className="rounded-md bg-[#F4F2EC] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#141413]"
                          >
                            {p === 'credential' ? tx.emailMethod : p}
                          </span>
                        ))}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between border-b border-[#F4F2EC] pb-2.5">
                      <dt className="text-[#7A756A]">{tx.memberSince}</dt>
                      <dd className="font-mono text-[11px] text-[#3D3A33]">
                        {data.user?.createdAt
                          ? new Date(data.user.createdAt).toLocaleDateString(htmlLang)
                          : '—'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-[#7A756A]">{tx.availableCredits}</dt>
                      <dd className="font-mono font-bold text-[#9A6700]">
                        {data.balance.toLocaleString()} {crUnit}
                      </dd>
                    </div>
                  </dl>
                </section>
              </div>
            )}

            {/* ================= TAB 2: SUBSCRIPTION & PLANS ================= */}
            {tab === 'billing' && (
              <div className="space-y-5">
                <section className="rounded-3xl border border-[#E7E4DC] bg-white p-6">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <div className="text-xs font-semibold text-[#7A756A]">{tx.activePlan}</div>
                      {data.subscription ? (
                        <>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                            <span className="font-display text-2xl font-bold text-[#141413]">
                              {data.subscription.productName || data.subscription.planName}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" />
                              {labelEnum(data.subscription.status)}
                            </span>
                            {formatPrice(data.subscription.amount, data.subscription.currency) && (
                              <span className="font-mono text-xs font-semibold text-[#5C584F]">
                                {formatPrice(data.subscription.amount, data.subscription.currency)}/
                                {intervalMap[data.subscription.interval || 'month'] ||
                                  data.subscription.interval ||
                                  'mo'}
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-xs text-[#666259]">
                            <strong className="text-[#141413]">
                              {data.subscription.creditsAmount?.toLocaleString() || '—'}
                            </strong>{' '}
                            {tx.creditsCycle} · {tx.renewsOn}{' '}
                            <strong className="font-mono text-[#141413]">
                              {data.subscription.currentPeriodEnd
                                ? new Date(data.subscription.currentPeriodEnd).toLocaleDateString(
                                    htmlLang
                                  )
                                : '—'}
                            </strong>
                          </p>
                        </>
                      ) : (
                        <>
                          <div className="mt-1.5 font-display text-2xl font-bold text-[#141413]">
                            {tx.freePlan}
                          </div>
                          <p className="mt-1 text-xs text-[#666259]">{tx.freePlanSub}</p>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {data.hasStripeCustomer && (
                        <button
                          type="button"
                          onClick={handleOpenPortal}
                          disabled={portalLoading}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#141413] bg-white px-4 py-2.5 text-xs font-bold text-[#141413] hover:bg-[#FAF9F5] disabled:opacity-50"
                        >
                          {portalLoading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <ExternalLink className="h-3.5 w-3.5" />
                          )}
                          <span>{tx.manageStripe}</span>
                        </button>
                      )}
                      <Link
                        href="/pricing"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#2A2A26]"
                      >
                        <span>{tx.upgradeBtn}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#FACC15]" />
                      </Link>
                    </div>
                  </div>
                  {portalError && (
                    <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
                      {portalError}
                    </div>
                  )}
                </section>

                {/* Subscription History */}
                <section className="rounded-3xl border border-[#E7E4DC] bg-white p-6">
                  <h3 className="mb-3 text-sm font-bold text-[#141413]">{tx.subHistory}</h3>
                  {!data.subscriptions || data.subscriptions.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#7A756A]">{tx.noSubs}</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#EFECE4] text-[11px] text-[#7A756A]">
                            <th className="py-2 pr-4">{tx.colPlan}</th>
                            <th className="py-2 pr-4">{tx.colStatus}</th>
                            <th className="py-2 pr-4">{tx.colAmount}</th>
                            <th className="py-2 pr-4">{tx.colCredits}</th>
                            <th className="py-2">{tx.colPeriodEnd}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F4F2EC]">
                          {data.subscriptions.map((s) => (
                            <tr key={s.id}>
                              <td className="py-2.5 pr-4 font-semibold text-[#141413]">
                                {s.productName || s.planName || s.subscriptionNo}
                              </td>
                              <td className="py-2.5 pr-4">
                                <span
                                  className={`rounded-full px-2 py-0.5 font-mono text-[10.5px] font-bold ${
                                    s.status === 'active'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-[#F4F2EC] text-[#666259]'
                                  }`}
                                >
                                  {s.status}
                                </span>
                              </td>
                              <td className="py-2.5 pr-4 font-mono text-[#3D3A33]">
                                {formatPrice(s.amount, s.currency) || '—'}
                              </td>
                              <td className="py-2.5 pr-4 font-mono text-[#9A6700]">
                                {s.creditsAmount ? `+${s.creditsAmount.toLocaleString()}` : '—'}
                              </td>
                              <td className="py-2.5 font-mono text-[#7A756A]">
                                {s.currentPeriodEnd
                                  ? new Date(s.currentPeriodEnd).toLocaleDateString()
                                  : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* ================= TAB 3: CREDITS & USAGE ================= */}
            {tab === 'usage' && (
              <div className="space-y-5">
                {/* 3 Credit KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5">
                    <div className="flex items-center justify-between text-xs text-[#666259]">
                      <span>{tx.availBalance}</span>
                      <Coins className="h-4 w-4 text-[#CA8A04]" />
                    </div>
                    <div className="mt-2 font-display text-3xl font-bold text-[#141413]">
                      {data.balance.toLocaleString()}
                    </div>
                    <p className="mt-1 text-[11px] text-[#7A756A]">{tx.fifoNote}</p>
                  </div>

                  <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5">
                    <div className="flex items-center justify-between text-xs text-[#666259]">
                      <span>{tx.totalConsumed}</span>
                      <Receipt className="h-4 w-4 text-[#7A756A]" />
                    </div>
                    <div className="mt-2 font-display text-3xl font-bold text-[#141413]">
                      {(data.stats?.totalConsumed ?? 0).toLocaleString()}
                    </div>
                    <p className="mt-1 text-[11px] text-[#7A756A]">
                      {data.stats?.renderCount ?? 0} {tx.recentRendersLabel}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5">
                    <div className="flex items-center justify-between text-xs text-[#666259]">
                      <span>{tx.totalGranted}</span>
                      <Sparkles className="h-4 w-4 text-emerald-600" />
                    </div>
                    <div className="mt-2 font-display text-3xl font-bold text-emerald-700">
                      {(data.stats?.totalGranted ?? 0).toLocaleString()}
                    </div>
                    <Link
                      href="/pricing"
                      className="mt-1 inline-block text-[11px] font-semibold text-[#9A6700] hover:underline"
                    >
                      {tx.topUpLink}
                    </Link>
                  </div>
                </div>

                {/* Active FIFO Credit Buckets */}
                {data.activeGrants && data.activeGrants.length > 0 && (
                  <section className="rounded-3xl border border-[#E7E4DC] bg-white p-6">
                    <h2 className="mb-3 text-sm font-bold text-[#141413]">{tx.activeBuckets}</h2>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {data.activeGrants.map((g) => (
                        <div
                          key={g.id}
                          className="rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] p-3.5 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#5C584F] border border-[#E7E4DC]">
                              {g.scene}
                            </span>
                            <span className="font-mono font-bold text-[#9A6700]">
                              {g.remaining.toLocaleString()} / {g.total.toLocaleString()}
                            </span>
                          </div>
                          <div className="mt-2 truncate text-[11px] font-medium text-[#3D3A33]">
                            {g.description || g.scene}
                          </div>
                          <div className="mt-1 font-mono text-[10.5px] text-[#7A756A]">
                            {g.expiresAt
                              ? `${tx.expiresPrefix}${new Date(g.expiresAt).toLocaleDateString()}`
                              : tx.neverExpires}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Recent AI Renders Consumption */}
                {data.recentTasks && data.recentTasks.length > 0 && (
                  <section className="rounded-3xl border border-[#E7E4DC] bg-white p-6">
                    <h2 className="mb-3 text-sm font-bold text-[#141413]">{tx.recentRendersTitle}</h2>
                    <div className="space-y-2.5">
                      {data.recentTasks.map((tk) => (
                        <div
                          key={tk.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F1EFE8] bg-[#FAF9F5] px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white border border-[#E7E4DC] text-[#CA8A04]">
                              {tk.mediaType === 'video' ? (
                                <Film className="h-4 w-4" />
                              ) : (
                                <ImageIcon className="h-4 w-4" />
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-[11px] font-bold text-[#141413]">
                                  {tk.model}
                                </span>
                                <span
                                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                    tk.status === 'completed'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : tk.status === 'failed'
                                        ? 'bg-rose-50 text-rose-700'
                                        : 'bg-amber-50 text-amber-800'
                                  }`}
                                >
                                  {labelEnum(tk.status)}
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-[#666259]">
                                {tk.prompt}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-3 font-mono text-[11px]">
                            <span className="font-bold text-[#141413]">
                              -{tk.costCredits} {crUnit}
                            </span>
                            <span className="hidden text-[#8A8579] sm:inline">
                              {new Date(tk.createdAt).toLocaleDateString(htmlLang)}
                            </span>
                            {tk.outputUrl && (
                              <a
                                href={tk.outputUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-[#DFDCD2] bg-white px-2 py-1 font-sans text-[11px] font-semibold text-[#141413] hover:border-[#141413]"
                              >
                                {tx.viewOutput}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Filterable Credit Ledger */}
                <section className="rounded-3xl border border-[#E7E4DC] bg-white p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-sm font-bold text-[#141413]">{tx.ledgerTitle}</h2>
                    <div className="inline-flex rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] p-0.5 text-[11px] font-bold">
                      {[
                        { id: 'all' as const, label: tx.filterAll },
                        { id: 'consume' as const, label: tx.filterConsume },
                        { id: 'grant' as const, label: tx.filterGrant },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setTxFilter(f.id)}
                          className={`rounded-lg px-2.5 py-1 transition ${
                            txFilter === f.id
                              ? 'bg-[#141413] text-[#FACC15]'
                              : 'text-[#5C584F] hover:text-[#141413]'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredTransactions.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#7A756A]">{tx.noTx}</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#EFECE4] text-[11px] text-[#7A756A]">
                            <th className="py-2 pr-4">{tx.colType}</th>
                            <th className="py-2 pr-4">{tx.colDelta}</th>
                            <th className="py-2 pr-4">{tx.colDesc}</th>
                            <th className="py-2">{tx.colDate}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F4F2EC]">
                          {filteredTransactions.map((tx) => {
                            const num = Number(tx.credits);
                            return (
                              <tr key={tx.id}>
                                <td className="py-2.5 pr-4 font-mono text-[11px] text-[#5C584F]">
                                  {labelEnum(tx.transactionScene || tx.transactionType)}
                                </td>
                                <td
                                  className={`py-2.5 pr-4 font-mono font-bold ${
                                    num >= 0 ? 'text-emerald-700' : 'text-[#141413]'
                                  }`}
                                >
                                  {num >= 0 ? `+${num}` : num}
                                </td>
                                <td className="py-2.5 pr-4 text-[#3D3A33]">
                                  {tx.description || tx.transactionNo}
                                </td>
                                <td className="py-2.5 font-mono text-[#7A756A]">
                                  {new Date(tx.createdAt).toLocaleString(htmlLang)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
