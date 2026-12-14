import { publishedSections } from '@/lib/ops/published';
import { industryFor, isWorkflow, resolveBrief } from '@/lib/seo/workflows';
import { studioText } from '@/lib/i18n/ui-extra';
import { localizedGuide } from '@/lib/seo/catalog';
import { PlaybookImage } from '@/components/PlaybookImage';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, Sparkles, Wand2, Zap } from 'lucide-react';
import { TopNav, type NavUserSummary } from '@/components/TopNav';
import { getCurrentUser } from '@/lib/auth';
import { getUserCreditSummary } from '@/lib/billing/credits';
import { getAppBaseUrl } from '@/lib/db';
import { getServerLocale } from '@/lib/i18n/server';
import { listPublishedPlaybooks } from '@/lib/kb/search';
import {
  USE_CASE_CATALOG,
  getModelSlug,
  getUseCaseBySlug,
  resolveUseCaseModels,
} from '@/lib/seo/catalog';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const section = (await publishedSections()).find(s => s.target === '/use-cases/' + slug);
  const guide = getUseCaseBySlug(slug) ?? section?.guide;
  if (!guide) return { title: 'Use Case Not Found' };

  const uc = localizedGuide(guide, await getServerLocale());
  const cover = industryFor('use-cases/' + slug)?.image;
  const base = getAppBaseUrl();
  return {
    title: uc.titleEn,
    description: uc.descriptionEn,
    alternates: { canonical: `${base}/use-cases/${uc.slug}` },
    openGraph: {
      title: uc.titleEn,
      description: uc.descriptionEn,
      url: `${base}/use-cases/${uc.slug}`,
      type: 'article',
      ...(cover?.startsWith('https:') ? { images: [cover] } : {}),
    },
  };
}

export default async function UseCaseDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const section = (await publishedSections()).find(s => s.target === '/use-cases/' + slug);
  const guide = getUseCaseBySlug(slug) ?? section?.guide;
  if (!guide) notFound();

  const industry = industryFor('use-cases/' + slug);
  const [locale, sessionUser, playbooks] = await Promise.all([
    getServerLocale(),
    getCurrentUser(),
    industry ? [] : listPublishedPlaybooks({ vertical: guide.verticals[0], limit: 4 }).catch(() => []),
  ]);
  const uc = localizedGuide(guide, locale);
  const key = 'use-cases/' + slug;
  const preset = isWorkflow(key);
  const sample =
    slug === 'amazon-listing-image-generator'
      ? 'bento-matcha'
      : slug === 'shopify-product-photography'
        ? 'obsidian-speaker'
        : null;
  const isZh = locale === 'zh';
  const base = getAppBaseUrl();
  const models = resolveUseCaseModels(uc);
  const primaryModel = models[0];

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

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: base },
      { '@type': 'ListItem', position: 2, name: 'Use Cases', item: `${base}/use-cases` },
      {
        '@type': 'ListItem',
        position: 3,
        name: uc.titleEn,
        item: `${base}/use-cases/${uc.slug}`,
      },
    ],
  };

  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: uc.faqs.map((f) => ({
      '@type': 'Question',
      name: isZh ? f.qZh : f.qEn,
      acceptedAnswer: {
        '@type': 'Answer',
        text: isZh ? f.aZh : f.aEn,
      },
    })),
  };

  const related = new Set([
    'ecommerce-product-photography',
    'shopify-product-photography',
    'amazon-listing-image-generator',
    'ai-commercial-video-ads',
  ]);
  const relevance = (other: string) =>
    Number(industry ? related.has(other) : !!industryFor('use-cases/' + other));
  const otherCases = USE_CASE_CATALOG.filter((x) => x.slug !== uc.slug)
    .sort((a, b) => relevance(b.slug) - relevance(a.slug))
    .slice(0, 4)
    .map((x) => localizedGuide(x, locale));

  return (
    <div className="min-h-screen bg-[#F9F8F4]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([breadcrumbLd, faqLd]).replace(/</g, '\\u003c'),
        }}
      />
      <TopNav user={navUser} />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Link
          href="/use-cases"
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C584F] hover:text-[#141413]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {isZh ? '返回全部应用场景' : 'Back to Use Cases'}
        </Link>

        <section className="flow-root rounded-3xl border border-[#E7E4DC] bg-white p-5 sm:p-10">
          {industry && (
            <figure className="mb-5 md:float-right md:ml-7 md:w-2/5">
              <img
                className="aspect-[5/3] w-full rounded-xl object-cover md:aspect-square"
                src={industry.image}
                alt={uc.headlineEn}
              />
              <figcaption className="mt-2 text-xs text-neutral-600">
                {industry.example ? (
                  <Link className="underline underline-offset-4" href={'/playbooks/' + industry.example}>
                    {studioText(locale, 'examplesSeo')} ↗
                  </Link>
                ) : (
                  studioText(locale, 'diagramSeo')
                )}
              </figcaption>
            </figure>
          )}
          {sample && (
            <figure className="mb-5 sm:float-right sm:ml-7 sm:w-2/5">
              <img
                className="aspect-[5/3] w-full rounded-xl object-cover"
                src={`/playbooks/showcase-${sample}.jpg`}
                alt={uc.headlineEn}
              />
              <figcaption className="mt-1 text-xs text-neutral-500">
                {studioText(locale, 'examplesSeo')}
              </figcaption>
            </figure>
          )}
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F3E1A0] bg-[#FEFCE8] px-3 py-1 font-mono text-[11px] font-bold text-[#9A6700]">
            <Sparkles className="h-3.5 w-3.5" />
            {isZh ? '垂类高转化创作方案' : 'Commercial Workflow Blueprint'}
          </div>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#141413] sm:text-4xl">
            {isZh ? uc.headlineZh : uc.headlineEn}
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#4E4A42]">
            {isZh ? uc.descriptionZh : uc.descriptionEn}
          </p>

          {industry ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 md:grid-cols-1">
              {(['photo', 'motion'] as const).map((shot) => {
                const brief = resolveBrief(key, shot)!;
                return (
                  <Link
                    key={shot}
                    href={brief.href}
                    className="group block rounded-2xl border border-[#E7E4DC] bg-[#FBFAF6] p-4 hover:border-[#A98208] focus-visible:outline-2"
                  >
                    <h2 className="flex items-center gap-2 font-display text-sm font-bold">
                      <Wand2 size={16} className="shrink-0 text-[#996800]" />
                      {studioText(locale, shot === 'motion' ? 'videoBrief' : 'photoBrief')}
                      <ArrowRight size={16} className="ml-auto shrink-0" />
                    </h2>
                    <p className="my-2 text-[13px] leading-relaxed text-[#4E4A42]">
                      {studioText(locale, brief.prompt)}
                    </p>
                    <span className="inline-flex items-center rounded-lg bg-[#141413] px-3 py-2 text-xs font-bold text-[#FACC15] group-hover:bg-[#34332e]">
                      {studioText(locale, 'prefill')}
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={
                  preset
                    ? '/studio?brief=' + key
                    : `/studio?model=${encodeURIComponent(primaryModel.id)}&mission=${encodeURIComponent(
                        isZh ? uc.starterPromptZh : uc.starterPromptEn,
                      )}`
                }
                className="inline-flex items-center gap-2 rounded-xl bg-[#141413] px-5 py-3 text-xs font-bold text-[#FACC15] hover:bg-[#2A2A26]"
              >
                <Wand2 className="h-4 w-4" />
                {preset
                  ? studioText(locale, 'prefill')
                  : isZh
                    ? '在 Agent 画板一键启动此工作流'
                    : 'Launch This Workflow in Studio'}
              </Link>
              <Link
                href={`/studio?model=${encodeURIComponent(primaryModel.id)}&workflow=direct`}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E2DFD5] bg-[#FAF9F5] px-5 py-3 text-xs font-bold text-[#141413] hover:border-[#141413]"
              >
                <Zap className="h-4 w-4 text-[#CA8A04]" />
                {isZh ? `用 ${primaryModel.name} 直接生成` : `Direct Generate with ${primaryModel.name}`}
              </Link>
            </div>
          )}
        </section>

        {section && !section.guide && locale === 'en' && (
          <section className="mt-6 rounded-2xl border border-[#E7E4DC] bg-white p-6">
            <h2 className="font-display text-lg font-bold">{section.heading}</h2>
            <p className="mt-2 text-sm">{section.intro}</p>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-stone-600">{section.example}</p>
          </section>
        )}
        {section?.guide && (
          <section className="mt-6 rounded-2xl border border-[#E7E4DC] bg-white p-6">
            <h2 className="font-display text-lg font-bold">{studioText(locale, 'editPrompt')}</h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed">{isZh ? uc.starterPromptZh : uc.starterPromptEn}</p>
          </section>
        )}

        {/* Recommended Models */}
        <section className="mt-8">
          <h2 className="mb-3 font-display text-lg font-bold text-[#141413]">
            {isZh ? '本场景推荐旗舰模型' : 'Recommended Models for This Workflow'}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {models.map((m) => (
              <div
                key={m.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E7E4DC] bg-white p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/models/${getModelSlug(m.id)}`}
                      className="font-display text-sm font-bold text-[#141413] hover:underline"
                    >
                      {m.name}
                    </Link>
                    <span className="rounded bg-[#FEF9E7] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#9A6700]">
                      {m.defaultCredits} {isZh ? '积分起' : 'cr+'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#5C584F]">{isZh ? m.bestForZh : m.bestFor}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#F1EFE8] pt-3">
                  <Link
                    href={`/models/${getModelSlug(m.id)}`}
                    className="text-xs font-semibold text-[#666259] hover:text-[#141413]"
                  >
                    {isZh ? '查看模型详情' : 'Model Details'}
                  </Link>
                  <Link
                    href={`/studio?model=${encodeURIComponent(m.id)}&workflow=direct`}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#141413] px-3 py-1.5 text-[11px] font-bold text-[#FACC15]"
                  >
                    {isZh ? '立即使用' : 'Use Model'}
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3-Step Blueprint */}
        <section className="mt-8 rounded-2xl border border-[#E7E4DC] bg-white p-6">
          <h2 className="font-display text-lg font-bold text-[#141413]">
            {isZh ? '3 步落地执行流程' : '3-Step Execution Blueprint'}
          </h2>
          <ol className="mt-4 space-y-3 text-xs leading-relaxed text-[#3D3A33]">
            {(isZh ? uc.stepsZh : uc.stepsEn).map((step, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#141413] font-mono text-[11px] font-bold text-[#FACC15]">
                  {i + 1}
                </span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* Matched Playbooks */}
        {playbooks.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 font-display text-lg font-bold text-[#141413]">
              {isZh ? '可一键做同款的灵感案例' : 'Ready-to-Remix Playbooks'}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {playbooks.map((pb) => {
                const img = pb.previewImageUrl || pb.referenceImageUrl;
                return (
                  <Link
                    key={pb.slug}
                    href={`/playbooks/${pb.slug}`}
                    className="group overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white hover:border-[#141413]"
                  >
                    {img && (
                      <div className="aspect-[4/3] overflow-hidden bg-[#EFECE4]">
                        <PlaybookImage
                          src={img}
                          alt={pb.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      </div>
                    )}
                    <div className="p-3.5">
                      <div className="line-clamp-2 text-xs font-bold text-[#141413]">
                        {isZh ? pb.titleZh || pb.title : pb.title}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* FAQs */}
        <section className="mt-8 rounded-2xl border border-[#E7E4DC] bg-white p-6">
          <h2 className="font-display text-lg font-bold text-[#141413]">
            {isZh ? '常见问题' : 'Frequently Asked Questions'}
          </h2>
          <div className="mt-4 divide-y divide-[#F1EFE8]">
            {uc.faqs.map((f, i) => (
              <div key={i} className="py-3.5 first:pt-0 last:pb-0">
                <h3 className="text-xs font-bold text-[#141413]">{isZh ? f.qZh : f.qEn}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5C584F]">{isZh ? f.aZh : f.aEn}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Cross-links */}
        <section className="mt-8">
          <h2 className="mb-3 font-display text-base font-bold text-[#141413]">
            {isZh ? '探索更多商业场景' : 'Explore More Workflows'}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {otherCases.map((o) => (
              <Link
                key={o.slug}
                href={`/use-cases/${o.slug}`}
                className="flex items-center justify-between rounded-xl border border-[#E7E4DC] bg-white px-4 py-3 text-xs font-bold text-[#141413] hover:border-[#141413]"
              >
                <span className="truncate">{isZh ? o.titleZh : o.titleEn}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#9A6700]" />
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
