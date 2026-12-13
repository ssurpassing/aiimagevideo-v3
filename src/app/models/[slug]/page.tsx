import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Film,
  Image as ImageIcon,
  Sparkles,
  Zap,
} from 'lucide-react';
import { TopNav, type NavUserSummary } from '@/components/TopNav';
import { getCurrentUser } from '@/lib/auth';
import { getUserCreditSummary } from '@/lib/billing/credits';
import { getAppBaseUrl } from '@/lib/db';
import { MODEL_CATALOG } from '@/lib/ai/model-catalog';
import { getServerLocale } from '@/lib/i18n/server';
import { listPublishedPlaybooks } from '@/lib/kb/search';
import {
  buildModelSeoMeta,
  getModelBySlug,
  getModelSlug,
} from '@/lib/seo/catalog';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const def = getModelBySlug(slug);
  if (!def) return { title: 'Model Not Found' };

  const meta = buildModelSeoMeta(def);
  const base = getAppBaseUrl();

  return {
    title: meta.titleEn,
    description: meta.descriptionEn,
    alternates: { canonical: `${base}/models/${meta.slug}` },
    openGraph: {
      title: meta.titleEn,
      description: meta.descriptionEn,
      url: `${base}/models/${meta.slug}`,
      type: 'website',
    },
  };
}

export default async function ModelDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const def = getModelBySlug(slug);
  if (!def) notFound();

  const [locale, sessionUser, playbooks] = await Promise.all([
    getServerLocale(),
    getCurrentUser(),
    listPublishedPlaybooks({ mediaType: def.mediaType, limit: 4 }).catch(() => []),
  ]);
  const isZh = locale === 'zh';
  const meta = buildModelSeoMeta(def);
  const base = getAppBaseUrl();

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

  const peerModels = MODEL_CATALOG.filter(
    (m) => m.mediaType === def.mediaType && m.id !== def.id
  ).slice(0, 6);

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: base },
      { '@type': 'ListItem', position: 2, name: 'Models', item: `${base}/models` },
      {
        '@type': 'ListItem',
        position: 3,
        name: def.name,
        item: `${base}/models/${meta.slug}`,
      },
    ],
  };

  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: meta.faqs.map((f) => ({
      '@type': 'Question',
      name: isZh ? f.qZh : f.qEn,
      acceptedAnswer: {
        '@type': 'Answer',
        text: isZh ? f.aZh : f.aEn,
      },
    })),
  };

  const appLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: `${def.name} on AIImageVideo`,
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Web',
    url: `${base}/models/${meta.slug}`,
    description: meta.descriptionEn,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  const tags = isZh ? def.tagsZh || def.tags || [] : def.tags || [];

  return (
    <div className="min-h-screen bg-[#F9F8F4]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([breadcrumbLd, faqLd, appLd]).replace(/</g, '\\u003c'),
        }}
      />
      <TopNav user={navUser} />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-5 flex items-center justify-between text-xs">
          <Link
            href="/models"
            className="inline-flex items-center gap-1.5 font-semibold text-[#5C584F] hover:text-[#141413]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isZh ? '返回全部模型' : 'Back to All Models'}
          </Link>
          <span className="font-mono text-[#7A756A]">
            {def.vendor} · {def.mediaType.toUpperCase()}
          </span>
        </div>

        {/* Hero Section */}
        <section className="rounded-3xl border border-[#E7E4DC] bg-white p-7 sm:p-9">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#141413] px-3 py-1 text-[11px] font-bold text-[#FACC15]">
              {def.mediaType === 'video' ? (
                <Film className="h-3.5 w-3.5" />
              ) : (
                <ImageIcon className="h-3.5 w-3.5" />
              )}
              {def.vendor}
            </span>
            {def.badge && (
              <span className="rounded-full border border-[#F3E1A0] bg-[#FEFCE8] px-3 py-1 font-mono text-[11px] font-bold text-[#9A6700]">
                {def.badge}
              </span>
            )}
            {tags.map((t) => (
              <span
                key={t}
                className="rounded-full border border-[#E7E4DC] bg-[#FAF9F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#4E4A42]"
              >
                {t}
              </span>
            ))}
          </div>

          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#141413] sm:text-4xl">
            {isZh
              ? `${def.name} · 在线 AI ${def.mediaType === 'video' ? '视频生成' : '商业生图'}`
              : `${def.name} AI ${def.mediaType === 'video' ? 'Video' : 'Image'} Generator`}
          </h1>

          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#4E4A42]">
            {isZh ? meta.descriptionZh : meta.descriptionEn}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href={`/studio?model=${encodeURIComponent(def.id)}&workflow=direct`}
              className="inline-flex items-center gap-2 rounded-xl bg-[#141413] px-5 py-3 text-xs font-bold text-[#FACC15] hover:bg-[#2A2A26]"
            >
              <Zap className="h-4 w-4" />
              {isZh
                ? `直接生成 · ${def.name}（${def.defaultCredits} 积分起）`
                : `Direct Generate with ${def.name} (${def.defaultCredits} cr+)`}
            </Link>
            <Link
              href={`/studio?model=${encodeURIComponent(def.id)}&workflow=plan`}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E2DFD5] bg-[#FAF9F5] px-5 py-3 text-xs font-bold text-[#141413] hover:border-[#141413]"
            >
              <Sparkles className="h-4 w-4 text-[#CA8A04]" />
              {isZh ? '用 AI 创意总监先策划方案' : 'Plan Concepts with AI Director'}
            </Link>
          </div>
        </section>

        {/* Specs & Live Pricing Table */}
        <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#E7E4DC] bg-white p-6 lg:col-span-7">
            <h2 className="font-display text-base font-bold text-[#141413]">
              {isZh ? '透明积分与规格对照表' : 'Transparent Credit Pricing by Spec'}
            </h2>
            <p className="mt-1 text-xs text-[#666259]">
              {isZh
                ? '实时对齐画板扣费引擎，渲染失败自动全额退还积分。'
                : 'Synced 1:1 with Studio billing. Failed upstream tasks are automatically refunded.'}
            </p>
            <div className="mt-4 overflow-hidden rounded-xl border border-[#EFECE4]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F5] font-mono text-[10.5px] uppercase text-[#666259]">
                  <tr>
                    <th className="px-3.5 py-2.5">{isZh ? '画质' : 'Resolution'}</th>
                    <th className="px-3.5 py-2.5">{isZh ? '规格 / 时长' : 'Duration / Unit'}</th>
                    <th className="px-3.5 py-2.5 text-right">{isZh ? '预计积分' : 'Credits'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFE8]">
                  {meta.pricingRows.map((row, idx) => (
                    <tr key={idx} className="bg-white">
                      <td className="px-3.5 py-2.5 font-mono font-bold text-[#141413]">
                        {row.resolution}
                      </td>
                      <td className="px-3.5 py-2.5 text-[#4E4A42]">
                        {isZh ? row.durationLabelZh : row.durationLabelEn}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono font-bold text-[#9A6700]">
                        {row.credits} {isZh ? '积分' : 'cr'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-[#E7E4DC] bg-white p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-[#141413]">
              {isZh ? '支持能力与参数限制' : 'Capabilities & Supported Specs'}
            </h2>
            <ul className="space-y-2.5 text-xs text-[#3D3A33]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong>{isZh ? '支持画幅：' : 'Aspect Ratios: '}</strong>
                  {def.aspectRatios.join(' · ')}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong>{isZh ? '输入方式：' : 'Input Modes: '}</strong>
                  {def.supportsTextToMedia && def.supportsImageToMedia
                    ? isZh
                      ? '支持纯文字生成 + 上传参考图（主体锁定/风格/首尾帧）'
                      : 'Text-to-Media + Reference Image guided (Subject Lock, Style, First/Last Frame)'
                    : def.supportsImageToMedia
                      ? isZh
                        ? '必传参考图模式（上传 1 张图片即可一键运行）'
                        : 'Reference Image required (upload 1 source photo to run)'
                      : isZh
                        ? '纯文本提示词驱动'
                        : 'Text-to-Media prompt driven'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong>{isZh ? '异步回调归档：' : 'Background Webhook Archive: '}</strong>
                  {isZh
                    ? '提交后关闭网页也可自动完成并永久归档至「我的作品」'
                    : 'Runs asynchronously in the background and archives automatically to My Assets'}
                </span>
              </li>
            </ul>
          </div>
        </section>

        {/* Related Curated Playbooks */}
        {playbooks.length > 0 && (
          <section className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#141413]">
                {isZh ? '精选实战玩法灵感' : 'Featured Playbooks & Prompt Formulas'}
              </h2>
              <Link
                href="/playbooks"
                className="text-xs font-bold text-[#9A6700] hover:text-[#141413]"
              >
                {isZh ? '浏览全部灵感 →' : 'Explore All →'}
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {playbooks.map((pb) => {
                const img = pb.previewImageUrl || pb.referenceImageUrl;
                return (
                  <Link
                    key={pb.slug}
                    href={`/playbooks/${pb.slug}`}
                    className="group overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white transition hover:border-[#141413]"
                  >
                    {img && (
                      <div className="aspect-[4/3] overflow-hidden bg-[#EFECE4]">
                        <img
                          src={img}
                          alt={pb.title}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      </div>
                    )}
                    <div className="p-3.5">
                      <div className="line-clamp-2 text-xs font-bold text-[#141413]">
                        {isZh ? pb.titleZh || pb.title : pb.title}
                      </div>
                      <div className="mt-1 font-mono text-[10px] text-[#7A756A]">
                        {pb.aspectRatio} · {pb.qualityScore} {isZh ? '分' : 'pts'}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* FAQ Section (Visible + FAQPage JSON-LD) */}
        <section className="mt-8 rounded-2xl border border-[#E7E4DC] bg-white p-6">
          <h2 className="font-display text-lg font-bold text-[#141413]">
            {isZh ? `${def.name} 常见问题` : `${def.name} Frequently Asked Questions`}
          </h2>
          <div className="mt-4 divide-y divide-[#F1EFE8]">
            {meta.faqs.map((f, i) => (
              <div key={i} className="py-3.5 first:pt-0 last:pb-0">
                <h3 className="text-xs font-bold text-[#141413]">
                  {isZh ? f.qZh : f.qEn}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5C584F]">
                  {isZh ? f.aZh : f.aEn}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Internal Linking: Peer Models */}
        <section className="mt-8">
          <h2 className="mb-3 font-display text-base font-bold text-[#141413]">
            {isZh
              ? `更多同类${def.mediaType === 'video' ? '视频' : '生图'}模型`
              : `More ${def.mediaType === 'video' ? 'AI Video' : 'AI Image'} Models`}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {peerModels.map((m) => (
              <Link
                key={m.id}
                href={`/models/${getModelSlug(m.id)}`}
                className="flex items-center justify-between rounded-xl border border-[#E7E4DC] bg-white px-3.5 py-2.5 text-xs font-bold text-[#141413] hover:border-[#141413]"
              >
                <span className="truncate">{m.name}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#9A6700]" />
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
