'use client';

import { PlaybookImage } from '@/components/PlaybookImage';
import { industryWorkflows } from '@/lib/seo/workflows';
import { storeText, studioText } from '@/lib/i18n/ui-extra';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Layers,
  Loader2,
  Palette,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';
import { getExtraMessages } from '@/lib/i18n/ui-extra';
import { getV3ExtraI18n } from '@/lib/i18n/v3-i18n';
import type { PlaybookCardData } from '@/components/VisualAgentBoard';

const examples = [
  ['portrait', 'kyoto-portrait', 'kodak-portra-400-golden-hour-identity-portrait', 'portrait-photo'],
  ['speaker', 'obsidian-speaker', 'luxury-obsidian-brass-studio-product-photography', '3d-product'],
  ['poster', 'swiss-poster', 'swiss-international-hex-brand-typography-poster', 'brand-poster'],
] as const;

export function LandingPage({
  flagshipPlaybooks,
  recentPlaybooks,
  totalPlaybooksCount,
}: {
  flagshipPlaybooks: PlaybookCardData[];
  recentPlaybooks: PlaybookCardData[];
  totalPlaybooksCount: number;
}) {
  const router = useRouter();
  const { locale, t } = useLocale();
  const isZh = locale === 'zh';
  const exploreTx = getExtraMessages(locale).explore;
  const footerTx = getV3ExtraI18n(locale).footerExtra;

  const missionInput = React.useRef<HTMLTextAreaElement>(null);
  const [heroMission, setHeroMission] = useState('');
  const [launching, setLaunching] = useState(false);
  const [activeVertical, setActiveVertical] = useState<string>('all');

  const categories = ['all', ...new Set(flagshipPlaybooks.map((item) => item.vertical).filter(Boolean))];
  const filteredShowcase = useMemo(() => {
    if (activeVertical === 'all') return flagshipPlaybooks;
    return flagshipPlaybooks.filter((p) => p.vertical === activeVertical);
  }, [flagshipPlaybooks, activeVertical]);

  const launchMission = (text: string) => {
    if (launching) return;
    setLaunching(true);
    const clean = text.trim();
    if (!clean) {
      router.push('/studio?new=1');
      return;
    }
    router.push(`/studio?mission=${encodeURIComponent(clean)}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    launchMission(heroMission);
  };

  return (
    <div className="min-h-screen bg-[#F9F8F4] text-[#141413]">
      <section className="mx-auto grid max-w-[1320px] items-center gap-6 px-4 py-6 sm:gap-10 sm:px-7 sm:py-12 lg:grid-cols-[0.94fr_1.06fr] lg:gap-14 lg:py-16">
        <div className="mx-auto w-full max-w-xl text-center lg:text-left">
          {totalPlaybooksCount > 0 && (
            <Link
              href="/playbooks"
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#655f52] hover:underline"
            >
              <Layers size={15} />
              {t.landing.eyebrowPrefix} {totalPlaybooksCount} {t.landing.eyebrowSuffix}
              <ArrowUpRight size={14} />
            </Link>
          )}
          <h1 className="mt-3 font-display text-[clamp(1.8rem,8.7vw,3.3rem)] font-bold leading-[1.08] tracking-[-0.045em] lg:text-[clamp(2.6rem,4.6vw,4rem)]">
            {t.landing.heroLine1}
            <br />
            <span className="box-decoration-clone bg-[linear-gradient(transparent_73%,#FACC15_73%,#FACC15_93%,transparent_93%)]">
              {t.landing.heroHighlight}
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-md text-pretty text-sm leading-relaxed text-[#5C584F] sm:text-base lg:mx-0 lg:mt-6">
            {t.landing.heroSub}
          </p>
          <form
            onSubmit={handleSubmit}
            className="mt-5 rounded-[20px] border border-[#D9D5CA] bg-white p-2.5 text-left shadow-[0_12px_32px_-15px_#382e1940] focus-within:border-[#141413] lg:mt-8 lg:p-3"
          >
            <textarea
              ref={missionInput}
              rows={2}
              aria-label={t.landing.inputPlaceholder}
              placeholder={t.landing.inputPlaceholder}
              value={heroMission}
              onChange={(e) => setHeroMission(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              className="block w-full resize-none bg-transparent px-2 pt-1 text-base outline-none placeholder:text-[#777369] lg:min-h-20"
            />
            <div className="mt-1 flex items-center justify-between gap-1">
              {!heroMission && (
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-1.5 px-2 text-xs font-semibold text-[#625e56] hover:text-black"
                  onClick={() => {
                    setHeroMission(studioText(locale, 'matchaTask'));
                    missionInput.current?.focus();
                  }}
                >
                  <Sparkles size={16} /> {t.landing.tryBrief}
                </button>
              )}
              <button
                type="submit"
                disabled={launching}
                className="flex ml-auto min-h-11 items-center justify-center gap-2 rounded-xl bg-[#141413] px-3 text-sm font-bold text-white hover:bg-[#34332e]"
              >
                {launching ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Wand2 size={16} className="text-[#FACC15]" />
                )}
                {t.landing.launchBtn}
              </button>
            </div>
          </form>
        </div>
        <div className="mx-auto grid aspect-[5/4] w-full max-w-2xl grid-cols-[1.2fr_1fr] grid-rows-2 gap-2 sm:gap-3">
          {examples.map(([key, image, slug, vertical], index) => (
            <Link
              key={slug}
              href={`/playbooks/${slug}`}
              className={`group relative overflow-hidden rounded-2xl bg-[#ECE9E0] sm:rounded-3xl ${index === 0 ? 'row-span-2' : ''}`}
            >
              <Image
                src={`/playbooks/showcase-${image}.jpg`}
                alt={studioText(locale, `${key}Title`)}
                fill
                priority={index === 0}
                loading={index ? 'eager' : undefined}
                sizes="(min-width: 1024px) 340px, (min-width: 700px) 365px, 54vw"
                className="object-cover motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-105"
              />
              <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-1 bg-gradient-to-t from-black/75 to-transparent p-3 pt-8 text-left text-xs font-semibold text-white sm:p-5 sm:pt-12 sm:text-sm">
                {exploreTx.verticals[vertical]}
                <ArrowUpRight size={16} className="shrink-0" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {flagshipPlaybooks.length > 0 && (
        <section className="border-y border-[#E7E4DC] bg-white py-8 lg:py-12">
          <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
            <div className="mb-5 flex min-w-0 flex-col justify-between gap-4 xl:flex-row xl:items-center">
              <div>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#141413] sm:text-4xl">
                  {t.landing.galleryTitle}
                </h2>
              </div>

              <div className="no-scrollbar min-w-0 -mx-1 flex flex-nowrap gap-1.5 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
                {categories.map((vertical) => {
                  const active = activeVertical === vertical;
                  return (
                    <button
                      key={vertical}
                      aria-pressed={active}
                      type="button"
                      onClick={() => setActiveVertical(vertical)}
                      className={`inline-flex min-h-[36px] shrink-0 whitespace-nowrap items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'border-[#141413] bg-[#141413] text-[#FACC15]'
                          : 'border-[#E7E4DC] bg-[#FAF9F5] text-[#4E4A42] hover:border-[#141413]'
                      }`}
                    >
                      {exploreTx.verticals[vertical] || vertical}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
              {filteredShowcase.map((pb) => {
                const img = pb.previewImageUrl || pb.referenceImageUrl;
                return (
                  <article
                    key={pb.slug}
                    className="studio-card group flex min-w-0 flex-col overflow-hidden rounded-2xl sm:rounded-3xl"
                  >
                    <Link href={`/playbooks/${pb.slug}`} className="block">
                      <div className="relative aspect-square sm:aspect-[4/3] overflow-hidden bg-[#EFECE4]">
                        {img && (
                          <PlaybookImage
                            src={img}
                            alt={pb.title}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                        )}
                        <div className="absolute left-2 top-2 max-w-[90%] truncate rounded-full bg-[#141413]/85 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#FACC15] backdrop-blur-xs">
                          {exploreTx.verticals[pb.vertical] || pb.vertical}
                        </div>
                        <div className="absolute right-3 top-3 hidden sm:block rounded-full bg-white/92 px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-[#141413]">
                          {pb.qualityScore}/100
                        </div>
                      </div>
                    </Link>

                    <div className="flex flex-1 flex-col p-2.5 sm:p-5">
                      <div className="mb-2 hidden sm:flex flex-wrap gap-1.5">
                        {(pb.techniquesJson || []).slice(0, 2).map((tech) => (
                          <span
                            key={tech}
                            className="rounded-md bg-[#F5F3ED] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#5C584F]"
                          >
                            {tech}
                          </span>
                        ))}
                        <span className="ml-auto font-mono text-[10px] text-[#8E897E]">
                          {pb.aspectRatio}
                        </span>
                      </div>

                      <Link href={`/playbooks/${pb.slug}`}>
                        <h3 className="line-clamp-2 font-display text-sm sm:text-base font-bold leading-snug text-[#141413] group-hover:text-[#9A6700]">
                          {isZh ? pb.titleZh || pb.title : pb.title}
                        </h3>
                      </Link>

                      <p className="mt-1.5 hidden sm:line-clamp-2 text-xs leading-relaxed text-[#666259]">
                        {pb.summary}
                      </p>

                      <div className="mt-auto flex items-center justify-between gap-2 pt-2 sm:border-t sm:border-[#F1EFE8] sm:pt-3.5 text-xs">
                        <Link
                          href={`/playbooks/${pb.slug}`}
                          className="hidden sm:inline-flex min-h-[36px] items-center rounded-lg px-2 py-1.5 font-semibold text-[#5C584F] hover:bg-[#FAF9F5] hover:text-[#141413]"
                        >
                          {exploreTx.readReport}
                        </Link>
                        <Link
                          href={`/studio?playbook=${encodeURIComponent(pb.slug)}`}
                          className="inline-flex w-full justify-center sm:w-auto min-h-10 items-center gap-1 rounded-xl bg-[#141413] px-3.5 py-1.5 text-xs font-bold text-[#FACC15] hover:bg-[#2A2A26]"
                        >
                          {exploreTx.remixNow.replace(/\s*→\s*$/, '')}
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-[1320px] px-4 pt-10 sm:px-6">
        <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
          {studioText(locale, 'industryHeading')}
        </h2>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {Object.entries(industryWorkflows).map(([key, item]) => (
            <Link key={key} href={'/' + key} className="group flex items-center gap-4 overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white pr-4 transition hover:border-[#141413]">
              <img alt="" loading="lazy" width={96} height={96} src={item.image} className="size-20 shrink-0 object-cover lg:size-24" />
              <span className="flex-1 text-sm font-bold lg:text-base">{storeText(locale,item.store).title}</span>
              <ArrowUpRight size={17} className="shrink-0 text-[#9A6700]" />
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:py-22">
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#9A6700]">
              {t.landing.pillarsEyebrow}
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#141413] sm:text-4xl">
              {t.landing.pillarsTitle}
            </h2>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-[#5C584F] sm:text-sm">
            {t.landing.pillarsSub}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              step: '01',
              icon: BookOpen,
            },
            {
              step: '02',
              icon: Layers,
            },
            {
              step: '03',
              icon: Palette,
            },
          ].map((item, index) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="flex flex-col justify-between rounded-3xl border border-[#E7E4DC] bg-white p-6"
              >
                <div>
                  <div className="mb-5 flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#141413] text-[#FACC15]">
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <span className="font-mono text-xs font-bold text-[#A59F91]">{item.step}</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#141413]">
                    {studioText(locale, (['library', 'spatial', 'oneClick'] as const)[index])}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#5C584F] sm:text-[13px]">
                    {studioText(
                      locale,
                      (['libraryDesc', 'spatialDesc', 'oneClickDesc'] as const)[index],
                    )}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 4: LIVE DAILY HARVESTED PLAYBOOK FEED (SEO INTERNAL LINKS) */}
      {recentPlaybooks.length > 0 && (
        <section className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#9A6700]">
                {t.landing.feedEyebrow}
              </span>
              <h2 className="mt-1.5 font-display text-2xl font-bold text-[#141413] sm:text-3xl">
                {t.landing.feedBrowseAll} ({totalPlaybooksCount})
              </h2>
            </div>

            <Link
              href="/playbooks"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDCD2] bg-white px-4 py-2.5 text-xs font-bold text-[#141413] hover:border-[#141413]"
            >
              {t.landing.feedBrowseAll}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {recentPlaybooks.slice(0, 6).map((pb) => (
              <Link
                key={pb.slug}
                href={`/playbooks/${pb.slug}`}
                className="studio-card group flex flex-col justify-between rounded-2xl p-4"
              >
                <div>
                  <div className="mb-1.5 flex items-center justify-between font-mono text-[10.5px]">
                    <span className="rounded bg-[#FAF9F5] px-2 py-0.5 font-bold uppercase text-[#9A6700] border border-[#EFECE4]">
                      {exploreTx.verticals[pb.vertical] || pb.vertical}
                    </span>
                    <span className="text-[#7A756A]">
                      {pb.aspectRatio} · {pb.qualityScore}/100
                    </span>
                  </div>
                  <h3 className="line-clamp-1 font-display text-sm font-bold text-[#141413] group-hover:text-[#9A6700]">
                    {isZh ? pb.titleZh || pb.title : pb.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#666259]">
                    {pb.summary}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-[#141413]">
                  <span>{exploreTx.readReport}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#CA8A04] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* SECTION 5: OBSIDIAN FINAL CTA */}
      <section className="mx-auto max-w-[1320px] px-4 pb-16 sm:px-6">
        <div className="relative overflow-hidden rounded-[2rem] border border-[#262522] bg-[#141413] px-6 py-12 text-white sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#FACC15]/15 blur-3xl" />
          <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[11px] font-bold text-[#FACC15]">
                <Sparkles className="h-3 w-3" />
                {t.landing.ctaBadge}
              </span>
              <h2 className="mt-4 font-display text-2xl font-bold tracking-tight sm:text-4xl">
                {t.landing.ctaTitle}
              </h2>
              <p className="mt-2.5 text-xs leading-relaxed text-white/70 sm:text-sm">
                {t.landing.ctaSub}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/studio?new=1"
                className="inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-6 py-3.5 text-xs font-bold text-[#141413] transition hover:bg-[#FDE047]"
              >
                <Wand2 className="h-4 w-4" />
                {t.landing.ctaPrimary}
              </Link>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-5 py-3.5 text-xs font-semibold text-white transition hover:bg-white/10"
              >
                {t.landing.ctaSecondary}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SEO-RICH STUDIO FOOTER */}
      <footer className="border-t border-[#E7E4DC] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-10 text-xs text-[#666259] sm:px-6">
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            <div className="col-span-2 sm:col-span-1">
              <div className="font-display text-sm font-bold text-[#141413]">AIImageVideo</div>
              <p className="mt-2 leading-relaxed text-[#7A756A]">{t.landing.footerTagline}</p>
            </div>

            <div>
              <div className="font-bold text-[#141413]">{footerTx.product}</div>
              <ul className="mt-2.5 space-y-2 font-medium">
                <li>
                  <Link href="/studio" className="hover:text-[#141413]">
                    {t.nav.studio}
                  </Link>
                </li>
                <li>
                  <Link href="/playbooks" className="hover:text-[#141413]">
                    {t.nav.playbooks}
                  </Link>
                </li>
                <li>
                  <Link href="/models" className="hover:text-[#141413]">
                    {footerTx.allModels}
                  </Link>
                </li>
                <li>
                  <Link href="/use-cases" className="hover:text-[#141413]">
                    {footerTx.useCases}
                  </Link>
                </li>
                <li>
                  <Link href="/pricing" className="hover:text-[#141413]">
                    {t.nav.pricing}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="font-bold text-[#141413]">{footerTx.flagshipModels}</div>
              <ul className="mt-2.5 space-y-2 font-medium">
                <li>
                  <Link href="/models/nano-banana-3" className="hover:text-[#141413]">
                    Nano Banana 3 (8K)
                  </Link>
                </li>
                <li>
                  <Link href="/models/veo-3-1" className="hover:text-[#141413]">
                    Veo 3.1 Lite (4K)
                  </Link>
                </li>
                <li>
                  <Link href="/models/kling-4-0-reference-to-video" className="hover:text-[#141413]">
                    Kling 4.0 Video
                  </Link>
                </li>
                <li>
                  <Link href="/models/happywan-video" className="hover:text-[#141413]">
                    HappyWan Audio Video
                  </Link>
                </li>
                <li>
                  <Link href="/models/seedream-5-5" className="hover:text-[#141413]">
                    Seedream 5.5
                  </Link>
                </li>
                <li>
                  <Link href="/models/gpt-image-2-6-flare" className="hover:text-[#141413]">
                    GPT Image 2.6 Flare
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="font-bold text-[#141413]">{footerTx.useCases}</div>
              <ul className="mt-2.5 space-y-2 font-medium">
                <li>
                  <Link href="/use-cases/amazon-listing-image-generator" className="hover:text-[#141413]">
                    {storeText(locale, 'amazon').title}
                  </Link>
                </li>
                <li>
                  <Link href="/use-cases/shopify-product-photography" className="hover:text-[#141413]">
                    {storeText(locale, 'shopify').title}
                  </Link>
                </li>
                <li>
                  <Link href="/use-cases/ecommerce-product-photography" className="hover:text-[#141413]">
                    {studioText(locale, 'photo')}
                  </Link>
                </li>
                <li>
                  <Link href="/use-cases/ai-commercial-video-ads" className="hover:text-[#141413]">
                    {studioText(locale, 'ads')}
                  </Link>
                </li>
                <li>
                  <Link href="/use-cases/bento-spec-infographics" className="hover:text-[#141413]">
                    {studioText(locale, 'bento')}
                  </Link>
                </li>
                <li>
                  <Link href="/use-cases/brand-posters-typography" className="hover:text-[#141413]">
                    {studioText(locale, 'poster')}
                  </Link>
                </li>
                <li>
                  <Link href="/use-cases/product-cutout-upscale" className="hover:text-[#141413]">
                    {studioText(locale, 'cutout')}
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#F1EFE8] pt-5 text-[11px] text-[#8A8579]">
            <span>© {new Date().getFullYear()} AIImageVideo</span>
            <div className="flex items-center gap-4">
              <Link href="/settings/billing" className="hover:text-[#141413]">
                {t.landing.billing}
              </Link>
              <Link href="/sign-in" className="hover:text-[#141413]">
                {t.nav.signIn}
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
