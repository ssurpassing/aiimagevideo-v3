'use client';

import { studioRequestError, studioText } from '@/lib/i18n/ui-extra';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Sparkles,
  Loader2,
  Zap,
  ShieldCheck,
  Infinity as InfinityIcon,
  Scissors,
  Film,
  Image as ImageIcon,
} from 'lucide-react';
import { TopNav, type NavUserSummary } from '@/components/TopNav';
import { useLocale } from '@/components/LocaleProvider';
import { getExtraMessages } from '@/lib/i18n/ui-extra';
import { getV3ExtraI18n } from '@/lib/i18n/v3-i18n';
import { CREDIT_PACKS, SUBSCRIPTION_PLANS } from '@/lib/billing/stripe-plans';
import { normalizeMediaParams } from '@/lib/ai/model-catalog';

const COST_REF_SPECS: Array<{
  modelId: string;
  label: string;
  resolution?: string;
  durationSec?: number;
}> = [
  { modelId: 'flux-3/klein', label: 'Flux 3 Klein', resolution: '1K' },
  { modelId: 'nano-banana-3', label: 'Nano Banana 3', resolution: '2K' },
  { modelId: 'seedream/5-5', label: 'Seedream 5.5', resolution: '2K' },
  { modelId: 'bytedance/seedance-v1-pro-fast', label: 'Seedance 1.0 Fast', resolution: '720p', durationSec: 5 },
  { modelId: 'veo-3-1', label: 'Veo 3.1 Lite', resolution: '720p', durationSec: 8 },
  { modelId: 'google/gemini-omni-flash-1-2', label: 'Gemini Omni 1.2', resolution: '720p', durationSec: 5 },
  { modelId: 'kling-4.0/keyframe-to-video', label: 'Kling 4.0', resolution: '720p', durationSec: 5 },
];

const COST_REF_ITEMS = [
  ...COST_REF_SPECS.map((item) => {
    const norm = normalizeMediaParams(item.modelId, {
      resolution: item.resolution,
      durationSec: item.durationSec,
    });
    const spec =
      norm.def.mediaType === 'video'
        ? `${norm.durationSec ?? norm.def.defaultDurationSec ?? 5}s · ${norm.resolution}`
        : norm.resolution;
    return {
      name: item.label,
      spec,
      credits: norm.credits,
      type: norm.def.mediaType as 'image' | 'video' | 'stitch',
    };
  }),
  { name: 'FFmpeg Stitch', spec: '2–8 clips', credits: 0, type: 'stitch' as const },
];

export default function PricingPage() {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const extra = getExtraMessages(locale);
  const tx = extra.pricing;
  const crUnit = extra.studioUi.crUnit;
  const v3 = getV3ExtraI18n(locale).pricingExtra;
  const [navUser, setNavUser] = useState<NavUserSummary>({ authenticated: false });
  const [billingCycle, setBillingCycle] = useState<'month' | 'year'>('month');
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/billing')
      .then((r) => r.json())
      .then((d) => {
        if (d?.authenticated) {
          setNavUser({
            authenticated: true,
            name: d.user?.name,
            email: d.user?.email,
            balance: d.balance,
            planName: d.subscription?.planName,
          });
        }
      })
      .catch(() => {});
  }, []);

  const visibleSubscriptions = SUBSCRIPTION_PLANS.filter((p) => p.interval === billingCycle);

  const handleCheckout = async (planId: string) => {
    setLoadingPlan(planId);
    setError('');
    try {
      const res = await fetch('/api/payment/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId }),
      });
      const data = await res.json();
      if (res.status === 401) {
        window.location.href = `/sign-in?next=/pricing`;
        return;
      }
      if (!res.ok || !data.checkoutUrl) {
        return setError(studioRequestError(locale, res.status, 'checkout'));
      }
      window.location.href = data.checkoutUrl;
    } catch {
      setError(studioText(locale, 'checkout'));
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F9F8F4]">
      <TopNav user={navUser} />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-12">
        {/* Header */}
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F3E1A0] bg-[#FEFCE8] px-3 py-1 text-xs font-semibold text-[#9A6700]">
            <Sparkles className="h-3.5 w-3.5" />
            {tx.badge}
          </span>
          <h1 className="mt-3 font-display text-3xl font-bold text-[#141413] sm:text-4xl">
            {tx.title}
          </h1>
          <p className="mt-2 text-xs text-amber-800">{studioText(locale, 'retention')}</p>
          <p className="mx-auto mt-2.5 max-w-2xl text-sm text-[#5C584F]">{tx.subtitle}</p>

          {/* Monthly / Yearly Toggle + Quick Jump to Credit Packs */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 sm:mt-7 sm:gap-3">
            <div className="inline-flex items-center rounded-2xl border border-[#E2DFD5] bg-white p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => setBillingCycle('month')}
                className={`min-h-[38px] rounded-xl px-4 py-2 text-xs font-bold transition ${
                  billingCycle === 'month'
                    ? 'bg-[#141413] text-[#FACC15] shadow-xs'
                    : 'text-[#5C584F] hover:text-[#141413]'
                }`}
              >
                {v3.monthly}
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('year')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  billingCycle === 'year'
                    ? 'bg-[#141413] text-[#FACC15] shadow-xs'
                    : 'text-[#5C584F] hover:text-[#141413]'
                }`}
              >
                <span>{v3.yearly}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    billingCycle === 'year'
                      ? 'bg-[#FACC15] text-[#141413]'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {v3.save17}
                </span>
              </button>
            </div>

            <a
              href="#credit-packs"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[#E2DFD5] bg-white px-4 py-2.5 text-xs font-bold text-[#3D3A33] transition hover:border-[#141413] hover:text-[#141413]"
            >
              <Zap className="h-3.5 w-3.5 text-[#CA8A04]" />
              {v3.jumpPacks}
            </a>
          </div>
        </div>

        {error && (
          <div className="mx-auto mt-6 max-w-lg rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-center text-xs text-rose-800">
            {error}
          </div>
        )}

        {/* Section 1: Subscription Plans (Monthly OR Yearly — never mixed!) */}
        <section className="mt-9">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {visibleSubscriptions.map((plan) => {
              const featured = Boolean(plan.featured);
              const isYearly = plan.interval === 'year';
              const displayName =
                v3.tierNames[plan.tier] || (isZh ? plan.nameZh : plan.name);
              const displayBadge =
                v3.tierBadges[plan.id] || (isZh ? plan.badgeZh || plan.badge : plan.badge);
              const displayFeatures =
                v3.tierFeatures[plan.id] || (isZh ? plan.featuresZh : plan.features);
              const monthlyRefCents =
                isYearly && plan.monthlyEquivalentCents
                  ? plan.monthlyEquivalentCents
                  : plan.priceCents;
              const originalMonthlyCents =
                isYearly && plan.tier === 'basic'
                  ? 1500
                  : isYearly && plan.tier === 'standard'
                    ? 4900
                    : isYearly && plan.tier === 'pro'
                      ? 9900
                      : null;

              return (
                <div
                  key={plan.id}
                  className={`flex flex-col rounded-3xl border p-6 transition ${
                    featured
                      ? 'border-[#141413] bg-[#141413] text-white shadow-xl'
                      : 'border-[#E7E4DC] bg-white text-[#141413] shadow-2xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-lg font-bold">{displayName}</span>
                    {displayBadge && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                          featured
                            ? 'bg-[#FACC15] text-[#141413]'
                            : 'border border-[#F3E1A0] bg-[#FEF9E7] text-[#9A6700]'
                        }`}
                      >
                        {displayBadge}
                      </span>
                    )}
                  </div>

                  {/* Price row */}
                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="font-display text-4xl font-bold">
                      ${(monthlyRefCents / 100).toFixed(monthlyRefCents % 100 === 0 ? 0 : 2)}
                    </span>
                    <span className={`text-xs ${featured ? 'text-white/70' : 'text-[#666259]'}`}>
                      / {tx.intervalMap.month || 'mo'}
                    </span>
                    {originalMonthlyCents && (
                      <span
                        className={`ml-1 text-xs line-through ${
                          featured ? 'text-white/40' : 'text-[#A09A8C]'
                        }`}
                      >
                        ${(originalMonthlyCents / 100).toFixed(0)}
                      </span>
                    )}
                  </div>

                  {/* Billing cycle + credit total summary */}
                  <div
                    className={`mt-1.5 font-mono text-xs font-semibold ${
                      featured ? 'text-[#FACC15]' : 'text-[#9A6700]'
                    }`}
                  >
                    {isYearly
                      ? v3.billedYearly(
                          (plan.priceCents / 100).toFixed(0),
                          plan.credits.toLocaleString()
                        )
                      : `${plan.credits.toLocaleString()} ${tx.creditsPer} ${tx.intervalMap.month || 'month'}`}
                  </div>

                  <ul className="mt-6 flex-1 space-y-2.5 text-xs leading-relaxed">
                    {displayFeatures.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            featured ? 'text-[#FACC15]' : 'text-emerald-600'
                          }`}
                        />
                        <span className={featured ? 'text-white/90' : 'text-[#3D3A33]'}>{f}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => handleCheckout(plan.id)}
                    disabled={loadingPlan === plan.id}
                    className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold transition disabled:opacity-50 ${
                      featured
                        ? 'bg-[#FACC15] text-[#141413] hover:bg-[#FDE047]'
                        : 'bg-[#141413] text-white hover:bg-[#2A2A26]'
                    }`}
                  >
                    {loadingPlan === plan.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {isYearly
                      ? v3.subscribeYearly((plan.priceCents / 100).toFixed(0))
                      : tx.subscribeBtn}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 2: One-Time Credit Top-Up Packs (Never Expire, No Auto-Renewal) */}
        <section
          id="credit-packs"
          className="mt-14 scroll-mt-20 rounded-3xl border border-[#E6E3DA] bg-white p-6 shadow-2xs sm:p-8"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E4DC] bg-[#FAF9F5] px-3 py-1 text-[11px] font-bold text-[#141413]">
                <Zap className="h-3.5 w-3.5 text-[#CA8A04]" />
                {v3.packsBadge}
              </div>
              <h2 className="mt-2.5 font-display text-2xl font-bold text-[#141413]">
                {v3.packsTitle}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#5C584F]">{v3.packsSub}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#5C584F]">
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#FAF9F5] px-2.5 py-1">
                <InfinityIcon className="h-3.5 w-3.5 text-[#CA8A04]" />
                {v3.neverExpires}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#FAF9F5] px-2.5 py-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                {v3.autoRefund}
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
            {CREDIT_PACKS.map((pack) => {
              const highlight = Boolean(pack.featured);
              const displayName =
                v3.tierNames[pack.tier] || (isZh ? pack.nameZh : pack.name);
              const displayBadge =
                v3.tierBadges[pack.id] || (isZh ? pack.badgeZh || pack.badge : pack.badge);
              const displayFeatures =
                v3.tierFeatures[pack.id] || (isZh ? pack.featuresZh : pack.features);
              const perCreditUsd = (pack.priceCents / pack.credits / 100).toFixed(4);

              return (
                <div
                  key={pack.id}
                  className={`flex flex-col rounded-2xl border p-5 transition ${
                    highlight
                      ? 'border-[#CA8A04] bg-[#FEFCE8]/60 shadow-sm'
                      : 'border-[#E7E4DC] bg-[#FAF9F5]/70 hover:border-[#CFC8B8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold text-[#141413]">
                      {displayName}
                    </span>
                    {displayBadge && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          highlight
                            ? 'bg-[#141413] text-[#FACC15]'
                            : 'border border-[#E2DFD5] bg-white text-[#5C584F]'
                        }`}
                      >
                        {displayBadge}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-1">
                      <span className="font-display text-3xl font-bold text-[#141413]">
                        ${(pack.priceCents / 100).toFixed(0)}
                      </span>
                      <span className="text-[11px] text-[#666259]">{v3.oneTime}</span>
                    </div>
                    <span className="rounded-lg bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#9A6700] shadow-2xs">
                      +{pack.credits.toLocaleString()} {crUnit}
                    </span>
                  </div>

                  <div className="mt-1 font-mono text-[10.5px] text-[#7A756A]">
                    {v3.perCreditForever(perCreditUsd)}
                  </div>

                  <ul className="mt-4 flex-1 space-y-2 text-[11.5px] leading-relaxed text-[#3D3A33]">
                    {displayFeatures.map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => handleCheckout(pack.id)}
                    disabled={loadingPlan === pack.id}
                    className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition disabled:opacity-50 ${
                      highlight
                        ? 'bg-[#141413] text-[#FACC15] hover:bg-[#2A2A26]'
                        : 'border border-[#141413] bg-white text-[#141413] hover:bg-[#141413] hover:text-white'
                    }`}
                  >
                    {loadingPlan === pack.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {v3.buyPack((pack.priceCents / 100).toFixed(0))}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 3: Transparent Model Credit Cost Reference Strip */}
        <section className="mt-10 rounded-3xl border border-[#E6E3DA] bg-white p-6 shadow-2xs">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-[#141413]">
              {v3.costRefTitle}
            </h3>
            <p className="mt-0.5 text-xs text-[#666259]">{v3.costRefSub}</p>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {COST_REF_ITEMS.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] px-3.5 py-3 sm:px-3 sm:py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#141413] sm:text-xs">
                    {item.type === 'stitch' ? (
                      <Scissors className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    ) : item.type === 'video' ? (
                      <Film className="h-3.5 w-3.5 shrink-0 text-[#CA8A04]" />
                    ) : (
                      <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#CA8A04]" />
                    )}
                    <span className="truncate">{item.name}</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#7A756A] sm:text-[10px]">{item.spec}</div>
                </div>
                <span
                  className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 font-mono text-[11.5px] font-bold sm:px-2 sm:py-0.5 sm:text-[11px] ${
                    item.credits === 0
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-[#FEF9E7] text-[#9A6700]'
                  }`}
                >
                  {item.credits === 0 ? v3.freeLabel : `${item.credits} ${crUnit}`}
                </span>
              </div>
            ))}
          </div>
        </section>

        <p className="mt-8 text-center text-xs text-[#7A756A]">
          {tx.alreadySubscribed}{' '}
          <Link
            href="/settings/billing"
            className="inline-flex min-h-[36px] items-center font-semibold text-[#141413] underline"
          >
            {tx.viewBilling}
          </Link>
        </p>
      </main>
    </div>
  );
}
