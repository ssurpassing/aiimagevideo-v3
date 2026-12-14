import { PlaybookImage } from '@/components/PlaybookImage';
import { opsText } from '@/lib/i18n/ui-extra';
import { record } from '@/lib/ops/events';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Sparkles, ArrowRight, Search } from 'lucide-react';
import { TopNav, type NavUserSummary } from '@/components/TopNav';
import { getCurrentUser } from '@/lib/auth';
import { getUserCreditSummary } from '@/lib/billing/credits';
import { getServerLocale } from '@/lib/i18n/server';
import { getExtraMessages } from '@/lib/i18n/ui-extra';
import { getV3ExtraI18n } from '@/lib/i18n/v3-i18n';
import { ensureFlagshipPlaybooksSeeded } from '@/lib/kb/harvester';
import { listPublishedPlaybooks, VERTICALS } from '@/lib/kb/search';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Explore Inspiration — Curated AI Image & Video Templates',
  description:
    'Explore daily curated AI image & 4K video creative inspiration with strategy breakdowns, visual formulas, and one-click Studio remixing.',
  alternates: {
    canonical: '/playbooks',
  },
};

export default async function PlaybooksPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; vertical?: string; media?: string }>;
}) {
  const sp = await searchParams;
  const q = sp.q || '';
  const vertical = sp.vertical || 'all';
  const media = sp.media === 'image' || sp.media === 'video' ? sp.media : 'all';

  await ensureFlagshipPlaybooksSeeded().catch(() => {});

  const [locale, sessionUser, items] = await Promise.all([
    getServerLocale(),
    getCurrentUser(),
    listPublishedPlaybooks({ q, vertical, mediaType: media, limit: 80 }).catch(() => []),
  ]);
  if (q && q.length <= 48 && !/[@/:?]|\d{6}/.test(q)) {
    await record('search', q.trim().toLowerCase(), sessionUser?.id, {empty: items.length === 0});
  }
  const tx = getExtraMessages(locale).explore;
  const badges = getV3ExtraI18n(locale).mediaBadge;

  let navUser: NavUserSummary = { authenticated: false };
  if (sessionUser) {
    const cs = await getUserCreditSummary(sessionUser.id).catch(() => ({
      balance: 0,
      activeSubscription: null,
    }));
    navUser = {
      authenticated: true,
      name: sessionUser.name,
      email: sessionUser.email,
      isAdmin: sessionUser.isAdmin,
      balance: cs.balance,
      planName: cs.activeSubscription?.planName || null,
    };
  }

  return (
    <div className="min-h-screen bg-[#F9F8F4]">
      <TopNav user={navUser} />

      <main className="mx-auto max-w-[1440px] px-3 py-4 sm:px-6 sm:py-8 lg:px-8">
        {/* Editorial SEO Masthead */}
        <section className="rounded-3xl border border-[#E7E4DC] bg-white p-4 sm:p-8">
          <div className="flex flex-col justify-between gap-3 sm:gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <div className="mb-2.5 hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#F3E1A0] bg-[#FEFCE8] px-3 py-1 text-xs font-semibold text-[#9A6700]">
                <Sparkles className="h-3.5 w-3.5" />
                {tx.badge}
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#141413] sm:text-4xl">
                {tx.title}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#5C584F]">
                {tx.subtitle}
              </p>
            </div>

            <Link
              href="/studio?new=1"
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#141413] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#2A2A26]"
            >
              {tx.openStudio.replace(/\s*→\s*$/, '')}
              <ArrowRight className="h-3.5 w-3.5 text-[#FACC15]" />
            </Link>
          </div>

          {/* Search & Vertical Filter Bar */}
          <form method="GET" action="/playbooks" className="mt-4 flex gap-2 sm:mt-6 sm:gap-3">
            <div className="relative min-w-0 flex-1 max-w-lg">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A756A]" />
              <input
                type="text"
                name="q"
                defaultValue={q}
                aria-label={tx.searchPlaceholder}
                placeholder={tx.searchPlaceholder}
                className="h-10 w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] py-2 pl-10 pr-4 text-base text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none sm:text-xs"
              />
              {vertical !== 'all' && <input type="hidden" name="vertical" value={vertical} />}
              {media !== 'all' && <input type="hidden" name="media" value={media} />}
            </div>
            <button
              type="submit"
              className="h-10 rounded-xl bg-[#141413] px-3 sm:px-5 text-xs font-semibold text-white hover:bg-[#2A2A26]"
            >
              {tx.searchBtn}
            </button>
          </form>

          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
            <div className="grid grid-cols-3 gap-1 sm:flex sm:items-center sm:gap-2">
              {[
                { id: 'all', label: tx.mediaAll },
                { id: 'image', label: tx.mediaImage },
                { id: 'video', label: tx.mediaVideo },
              ].map((m) => {
                const active = media === m.id;
                const qs = new URLSearchParams();
                if (q) qs.set('q', q);
                if (vertical !== 'all') qs.set('vertical', vertical);
                if (m.id !== 'all') qs.set('media', m.id);
                const href = qs.toString() ? `/playbooks?${qs.toString()}` : '/playbooks';
                return (
                  <Link
                    key={m.id}
                    href={href}
                    className={`inline-flex min-h-10 items-center justify-center text-balance rounded-xl border px-1 py-1.5 text-center text-[11px] font-bold [overflow-wrap:anywhere] sm:min-h-9 sm:px-3.5 sm:text-xs transition ${
                      active
                        ? 'border-[#141413] bg-[#FEF08A] text-[#141413]'
                        : 'border-[#E7E4DC] bg-white text-[#4E4A42] hover:border-[#141413]'
                    }`}
                  >
                    {m.label}
                  </Link>
                );
              })}
            </div>
            <span className="mx-1 hidden h-4 w-px bg-[#DFDCD2] sm:inline-block" />
            <div className="no-scrollbar -mx-1 flex flex-nowrap items-center gap-2 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
              {VERTICALS.map((v) => {
                const active = vertical === v.id;
                const qs = new URLSearchParams();
                if (q) qs.set('q', q);
                if (v.id !== 'all') qs.set('vertical', v.id);
                if (media !== 'all') qs.set('media', media);
                const href = qs.toString() ? `/playbooks?${qs.toString()}` : '/playbooks';
                return (
                  <Link
                    key={v.id}
                    href={href}
                    className={`inline-flex min-h-[36px] shrink-0 whitespace-nowrap items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-[#141413] bg-[#141413] text-white'
                        : 'border-[#E7E4DC] bg-[#FAF9F5] text-[#4E4A42] hover:border-[#141413]'
                    }`}
                  >
                    {tx.verticals[v.id] || v.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* Playbook Grid */}
        <section className="mt-4 sm:mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((pb) => {
            const img = pb.previewImageUrl || pb.referenceImageUrl;
            return (
              <article
                key={pb.id}
                className="studio-card group flex flex-col overflow-hidden rounded-2xl"
              >
                <Link href={`/playbooks/${pb.slug}`} className="block">
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#EFECE4]">
                    {img ? (
                      <PlaybookImage
                        src={img}
                        alt={pb.title}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="dot-grid flex h-full flex-col justify-between p-4">
                        <span className="self-start rounded-md bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#9A6700] border border-[#E7E4DC]">
                          {pb.aspectRatio} · {badges.playbook}
                        </span>
                        <p className="line-clamp-4 font-mono text-[11px] leading-relaxed text-[#3D3A33]">
                          {pb.promptTemplate}
                        </p>
                      </div>
                    )}
                    {pb.sourceAuthor === 'CC0' && <span className="absolute bottom-3 left-3 rounded bg-black/75 px-2 py-1 text-xs text-white">{opsText(locale,'cc0Reference')}</span>}
                    {img?.includes('/v3/playbooks/ai/') && <span className="absolute bottom-3 left-3 rounded bg-black/70 px-2 py-1 text-xs text-white">{opsText(locale,'kbAiCover')}</span>}
                    <div className="absolute right-3 top-3 rounded-full bg-white/92 px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#141413] border border-[#E7E4DC]">
                      {pb.qualityScore}{tx.scoreUnit}
                    </div>
                  </div>
                </Link>

                <div className="flex flex-1 flex-col p-4">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase ${
                          pb.mediaType === 'video'
                            ? 'bg-[#141413] text-[#FACC15]'
                            : 'bg-[#FEF9E7] text-[#9A6700] border border-[#F3E1A0]'
                        }`}
                      >
                        {pb.mediaType === 'video' ? badges.video : badges.image}
                      </span>
                      <span className="rounded-md bg-[#F4F2EC] px-2 py-0.5 font-semibold text-[#3D3A33]">
                        {tx.verticals[pb.vertical] || pb.vertical}
                      </span>
                    </div>
                    <span className="break-all font-mono text-[10px] text-[#7A756A]">{pb.modelFamily}</span>
                  </div>

                  <Link href={`/playbooks/${pb.slug}`}>
                    <h2 className="line-clamp-2 text-sm font-bold leading-snug text-[#141413] group-hover:text-[#9A6700]">
                      {locale === 'zh' ? pb.titleZh || pb.title : pb.title}
                    </h2>
                  </Link>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#666259]">
                    {pb.summary}
                  </p>

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#F1EFE8] pt-3 text-xs">
                    <Link
                      href={`/playbooks/${pb.slug}`}
                      className="inline-flex min-h-[36px] items-center rounded-lg px-2 py-1.5 font-semibold text-[#5C584F] hover:bg-[#FAF9F5] hover:text-[#141413]"
                    >
                      {tx.readReport}
                    </Link>
                    <Link
                      href={`/studio?playbook=${encodeURIComponent(pb.slug)}`}
                      className="inline-flex min-h-[36px] items-center rounded-xl bg-[#141413] px-3.5 py-1.5 text-xs font-semibold text-[#FACC15] hover:bg-[#2A2A26]"
                    >
                      {tx.remixNow}
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </main>
    </div>
  );
}
