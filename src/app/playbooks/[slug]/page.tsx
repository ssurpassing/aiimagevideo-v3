import { PlaybookImage } from '@/components/PlaybookImage';
import { opsText } from '@/lib/i18n/ui-extra';
import { feeds } from '@/lib/kb/sources';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Sparkles, CheckCircle2, AlertTriangle, ExternalLink } from 'lucide-react';
import { TopNav, type NavUserSummary } from '@/components/TopNav';
import {
  PlaybookCustomizer,
  PlaybookHeroRemixButton,
} from '@/components/PlaybookCustomizer';
import { getCurrentUser } from '@/lib/auth';
import { getUserCreditSummary } from '@/lib/billing/credits';
import { getAppBaseUrl } from '@/lib/db';
import { getModelDefinition } from '@/lib/ai/model-catalog';
import { getServerLocale } from '@/lib/i18n/server';
import { getExtraMessages } from '@/lib/i18n/ui-extra';
import { getV3ExtraI18n } from '@/lib/i18n/v3-i18n';
import { getPlaybookBySlug, listPublishedPlaybooks } from '@/lib/kb/search';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const pb = await getPlaybookBySlug(slug);
  if (!pb) return { title: 'Playbook Not Found' };

  const base = getAppBaseUrl();
  const img = pb.previewImageUrl || pb.referenceImageUrl;
  const ogImg = img?.startsWith('http') ? img : img ? `${base}${img}` : undefined;
  const modelDef = getModelDefinition(pb.modelFamily);
  const modalityLabel = pb.mediaType === 'video' ? 'AI Video Playbook' : 'AI Image Playbook';

  return {
    title: `${pb.title} — ${modelDef.name} ${modalityLabel}`,
    description: pb.summary,
    alternates: { canonical: `${base}/playbooks/${pb.slug}` },
    openGraph: {
      title: `${pb.title} — ${modelDef.name}`,
      description: pb.summary,
      url: `${base}/playbooks/${pb.slug}`,
      images: ogImg ? [{ url: ogImg }] : undefined,
    },
  };
}

export default async function PlaybookDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const pb = await getPlaybookBySlug(slug);
  if (!pb) notFound();

  const [locale, sessionUser, related] = await Promise.all([
    getServerLocale(),
    getCurrentUser(),
    listPublishedPlaybooks({ vertical: pb.vertical, limit: 4 }).catch(() => []),
  ]);
  const tx = getExtraMessages(locale).explore;
  const feed = feeds.find(f=>f.repo===pb.sourceRepo) || (pb.sourceRepo==='ZeroLu/awesome-nanobanana-pro'?{repo:pb.sourceRepo,license:'CC BY 4.0'}:undefined);
  const pbExtra = getV3ExtraI18n(locale).playbooksExtra;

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

  const report = pb.reportJson;
  const heroImage = pb.previewImageUrl || pb.referenceImageUrl;
  const label = pb.sourceAuthor === 'CC0' ? 'cc0Reference' : heroImage.includes('/v3/playbooks/ai/')?'kbAiCover':heroImage.includes('/v3/playbooks/frame/')?'kbFrame':heroImage.includes('/v3/playbooks/image/')?'kbThumb':'';
  const base = getAppBaseUrl();
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: pb.title,
      description: pb.summary,
      step: (report.stepByStepGuide || []).map((text, idx) => ({
        '@type': 'HowToStep',
        position: idx + 1,
        text,
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: base },
        { '@type': 'ListItem', position: 2, name: 'Explore Playbooks', item: `${base}/playbooks` },
        {
          '@type': 'ListItem',
          position: 3,
          name: pb.title,
          item: `${base}/playbooks/${pb.slug}`,
        },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-[#F9F8F4]">
      <TopNav user={navUser} />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-5 flex items-center justify-between">
          <Link
            href="/playbooks"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C584F] hover:text-[#141413]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {tx.backToExplore}
          </Link>
          <span className="font-mono text-xs text-[#7A756A]">
            {tx.verticals[pb.vertical] || pb.vertical} · {pb.qualityScore}{tx.scoreUnit} · {pb.aspectRatio}
          </span>
        </div>

        {/* Hero 2-Column Overview */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="overflow-hidden rounded-3xl border border-[#E7E4DC] bg-white lg:col-span-5">
            {heroImage ? (
              <PlaybookImage
                src={heroImage}
                alt={pb.title}
                className="h-full max-h-[520px] w-full object-contain"
              />
            ) : (
              <div className="dot-grid flex h-80 flex-col items-center justify-center p-8 text-center">
                <Sparkles className="mb-2 h-7 w-7 text-[#CA8A04]" />
                <p className="text-sm font-bold text-[#141413]">{pbExtra.readyTitle}</p>
                <p className="mt-1 text-xs text-[#666259]">{pbExtra.readySub}</p>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-[#E7E4DC] bg-white p-6 sm:p-8 lg:col-span-7">
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#141413] px-3 py-0.5 text-[11px] font-semibold text-[#FACC15]">
                  {pb.modelFamily}
                </span>
                {(pb.techniquesJson || []).map((t) => (
                  <span
                    key={t}
                    className="rounded-full border border-[#E7E4DC] bg-[#FAF9F5] px-2.5 py-0.5 font-mono text-[10.5px] text-[#4E4A42]"
                  >
                    {t}
                  </span>
                ))}
              </div>

              <h1 className="font-display text-2xl font-bold leading-tight text-[#141413] sm:text-3xl">
                {locale === 'zh' ? pb.titleZh || pb.title : pb.title}
              </h1>
              {locale === 'zh' && pb.titleZh && pb.title !== pb.titleZh && (
                <p className="mt-1 text-sm font-medium text-[#7A756A]">{pb.title}</p>
              )}
              <p className="mt-3 text-sm leading-relaxed text-[#4E4A42]">{pb.summary}</p>

              <div className="mt-5 rounded-2xl border border-[#F3E1A0] bg-[#FEFCE8] p-4">
                <div className="text-xs font-bold text-[#9A6700]">{tx.whyItWorks}</div>
                <p className="mt-1 text-xs leading-relaxed text-[#5C4911]">{report.whyItWorks}</p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE4] pt-5">
              <div className="text-xs text-[#666259]">
                {tx.targetLabel} <strong className="text-[#141413]">{report.targetAudience}</strong>
              </div>
              <PlaybookHeroRemixButton slug={pb.slug} label={tx.openInBoard} />
            </div>
          </div>
        </section>

        {/* Deep Decision Report Breakdown */}
        <section className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <PlaybookCustomizer
              slug={pb.slug}
              promptTemplate={pb.promptTemplate}
              variables={pb.variablesJson || []}
            />

            <div className="rounded-2xl border border-[#E7E4DC] bg-white p-6">
              <h2 className="text-sm font-bold text-[#141413]">{tx.stepByStep}</h2>
              <ol className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#3D3A33]">
                {(report.stepByStepGuide || []).map((step, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#141413] font-mono text-[10px] font-bold text-[#FACC15]">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5">
              <h2 className="text-sm font-bold text-[#141413]">{tx.visualFormula}</h2>
              <dl className="mt-3 space-y-2.5 text-xs">
                <div>
                  <dt className="font-semibold text-[#7A756A]">{tx.subject}</dt>
                  <dd className="mt-0.5 text-[#141413]">{report.visualFormula?.subject}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#7A756A]">{tx.composition}</dt>
                  <dd className="mt-0.5 text-[#141413]">{report.visualFormula?.composition}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#7A756A]">{tx.lighting}</dt>
                  <dd className="mt-0.5 text-[#141413]">{report.visualFormula?.lighting}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#7A756A]">{tx.palette}</dt>
                  <dd className="mt-0.5 text-[#141413]">{report.visualFormula?.palette}</dd>
                </div>
                {report.visualFormula?.typography && (
                  <div>
                    <dt className="font-semibold text-[#7A756A]">{tx.typography}</dt>
                    <dd className="mt-0.5 text-[#141413]">{report.visualFormula.typography}</dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#141413]">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                {tx.requiredInputs}
              </h2>
              <ul className="mt-2.5 space-y-1.5 text-xs text-[#3D3A33]">
                {(report.requiredInputs || []).map((req, i) => (
                  <li key={i}>• {req}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-rose-200/80 bg-rose-50/60 p-5">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-rose-800">
                <AlertTriangle className="h-4 w-4" />
                {tx.pitfalls}
              </h2>
              <ul className="mt-2.5 space-y-1.5 text-xs text-rose-950/85">
                {(report.pitfalls || []).map((pit, i) => (
                  <li key={i}>• {pit}</li>
                ))}
              </ul>
            </div>

            {label && <p className="text-xs text-stone-600">{opsText(locale,label)}{label==='kbAiCover'?' · Flux 3 Klein':label==='kbFrame'?' · YouMind-OpenLab':''}</p>}
            {pb.sourceUrl && (
              <div className="flex items-center justify-between rounded-xl border border-[#E7E4DC] bg-white px-4 py-3 text-xs text-[#666259]">
                <span>{pbExtra.sourceLabel} <a href={feed ? 'https://github.com/'+feed.repo : pb.sourceUrl} target="_blank" rel="noreferrer" className="underline">{pb.sourceRepo.startsWith('pixexid/')?'Image prompt patterns, by pixexid':pb.sourceRepo || pb.sourceAuthor}</a>
                  {feed && <> · {pb.sourceRepo.startsWith('uniqaiapp/') ? 'UniqAI' : pb.sourceAuthor}{pb.sourceRepo.startsWith('pixexid/')&&pb.sourceUrl.startsWith('https://pixexid.com/i/')&&<a className="underline" href={pb.sourceUrl}> · Pixexid ↗</a>} · <a className="underline" href={feed.license==='CC0 1.0'?'https://creativecommons.org/publicdomain/zero/1.0/':'https://creativecommons.org/licenses/by/4.0/'}>{feed.license}</a></>}</span>
                <a
                  href={pb.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#141413] hover:underline"
                >
                  {pbExtra.originLink} <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>
        </section>

        {/* Related Playbooks for Internal SEO Linking */}
        {related.filter((r) => r.slug !== pb.slug).length > 0 && (
          <section className="mt-10 border-t border-[#E7E4DC] pt-7">
            <h2 className="mb-4 text-base font-bold text-[#141413]">{tx.related}</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {related
                .filter((r) => r.slug !== pb.slug)
                .slice(0, 3)
                .map((r) => (
                  <Link
                    key={r.slug}
                    href={`/playbooks/${r.slug}`}
                    className="studio-card rounded-2xl p-4"
                  >
                    <div className="font-mono text-[10.5px] font-bold text-[#9A6700]">
                      {tx.verticals[r.vertical] || r.vertical} · {r.qualityScore}{tx.scoreUnit}
                    </div>
                    <div className="mt-1 text-sm font-bold text-[#141413]">
                      {locale === 'zh' ? r.titleZh || r.title : r.title}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-[#666259]">{r.summary}</p>
                  </Link>
                ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
