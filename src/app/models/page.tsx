import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Film, Image as ImageIcon, Sparkles, Zap } from 'lucide-react';
import { TopNav, type NavUserSummary } from '@/components/TopNav';
import { getCurrentUser } from '@/lib/auth';
import { getUserCreditSummary } from '@/lib/billing/credits';
import { getAppBaseUrl } from '@/lib/db';
import { MODEL_CATALOG, MODEL_COUNTS } from '@/lib/ai/model-catalog';
import { getServerLocale } from '@/lib/i18n/server';
import { getModelSlug } from '@/lib/seo/catalog';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const base = getAppBaseUrl();
  return {
    title: `All ${MODEL_COUNTS.total} AI Image & Video Models (Nano Banana 3, Veo 3.1, Kling 4.0)`,
    description: `Compare all ${MODEL_COUNTS.image} AI image models and ${MODEL_COUNTS.video} AI video models available in AIImageVideo V3 Studio — including Nano Banana 3 (8K), Seedream 5.5, GPT Image 2.6, Veo 3.1 Lite, HappyWan, and Kling 4.0.`,
    alternates: { canonical: `${base}/models` },
    openGraph: {
      title: `All ${MODEL_COUNTS.total} AI Image & Video Models | AIImageVideo`,
      description: `Transparent credit pricing, resolution specs, and 1-click Studio generation across ${MODEL_COUNTS.total} flagship AI models.`,
      url: `${base}/models`,
    },
  };
}

export default async function ModelsIndexPage() {
  const [locale, sessionUser] = await Promise.all([
    getServerLocale(),
    getCurrentUser(),
  ]);
  const isZh = locale === 'zh';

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

  const imageModels = MODEL_CATALOG.filter((m) => m.mediaType === 'image');
  const videoModels = MODEL_CATALOG.filter((m) => m.mediaType === 'video');
  const base = getAppBaseUrl();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `AIImageVideo ${MODEL_COUNTS.total} AI Image & Video Models`,
    url: `${base}/models`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: MODEL_CATALOG.length,
      itemListElement: MODEL_CATALOG.map((m, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: m.name,
        url: `${base}/models/${getModelSlug(m.id)}`,
      })),
    },
  };

  return (
    <div className="min-h-screen bg-[#F9F8F4]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <TopNav user={navUser} />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-[#E7E4DC] bg-white p-7 sm:p-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#F3E1A0] bg-[#FEFCE8] px-3 py-1 font-mono text-[11px] font-bold text-[#9A6700]">
            <Sparkles className="h-3.5 w-3.5" />
            {isZh
              ? `实时接入 ${MODEL_COUNTS.total} 款最新旗舰模型（${MODEL_COUNTS.image} 生图 · ${MODEL_COUNTS.video} 视频）`
              : `${MODEL_COUNTS.total} Live Flagship Models (${MODEL_COUNTS.image} Image · ${MODEL_COUNTS.video} Video)`}
          </div>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#141413] sm:text-4xl">
            {isZh
              ? '全系 AI 生图与 4K 视频模型矩阵'
              : 'All AI Image & 4K Video Models in One Studio'}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#5C584F]">
            {isZh
              ? '按透明积分对比 Nano Banana 3、Seedream 5.5、GPT Image 2.6、Veo 3.1 Lite、HappyWan 与 Kling 4.0 等全部最新旗舰模型，点击任意模型查看详细规格与提示词攻略，或一键进入画板直接生成。'
              : 'Compare Nano Banana 3, Seedream 5.5, GPT Image 2.6, Veo 3.1 Lite, HappyWan, and Kling 4.0 side-by-side with transparent per-resolution pricing and 1-click Studio generation.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link
              href="/studio"
              className="inline-flex items-center gap-2 rounded-xl bg-[#141413] px-5 py-2.5 text-xs font-bold text-[#FACC15] hover:bg-[#2A2A26]"
            >
              <Zap className="h-3.5 w-3.5" />
              {isZh ? '进入 Agent 画板创作' : 'Open Visual Studio'}
            </Link>
            <Link
              href="/use-cases"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E2DFD5] bg-[#FAF9F5] px-4 py-2.5 text-xs font-bold text-[#141413] hover:border-[#141413]"
            >
              {isZh ? '按应用场景选模型 →' : 'Browse Use Cases →'}
            </Link>
          </div>
        </div>

        {/* Image Models Grid */}
        <section className="mt-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-[#141413]">
              <ImageIcon className="h-5 w-5 text-[#CA8A04]" />
              {isZh
                ? `AI 生图模型（${imageModels.length} 款）`
                : `AI Image Models (${imageModels.length})`}
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {imageModels.map((m) => {
              const slug = getModelSlug(m.id);
              return (
                <article
                  key={m.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E7E4DC] bg-white p-5 transition hover:border-[#141413] hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-[#F2EFE8] px-2 py-0.5 font-mono text-[10px] font-bold text-[#5C584F]">
                        {m.vendor}
                      </span>
                      <span className="rounded-md bg-[#FEF9E7] px-2 py-0.5 font-mono text-[11px] font-bold text-[#9A6700]">
                        {m.defaultCredits} {isZh ? '积分起' : 'cr+'}
                      </span>
                    </div>
                    <h3 className="mt-2.5 font-display text-base font-bold text-[#141413]">
                      <Link href={`/models/${slug}`} className="hover:underline">
                        {m.name}
                      </Link>
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5C584F]">
                      {isZh ? m.bestForZh : m.bestFor}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[10px] text-[#7A756A]">
                      <span className="rounded bg-[#FAF9F5] px-2 py-0.5 border border-[#EFECE4]">
                        {m.resolutions.join(' / ')}
                      </span>
                      {!m.supportsTextToMedia && (
                        <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-800 border border-amber-200">
                          {isZh ? '需上传原图' : 'Image Required'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#F1EFE8] pt-3">
                    <Link
                      href={`/models/${slug}`}
                      className="text-xs font-bold text-[#5C584F] hover:text-[#141413]"
                    >
                      {isZh ? '查看规格与定价' : 'Specs & Pricing'}
                    </Link>
                    <Link
                      href={`/studio?model=${encodeURIComponent(m.id)}&workflow=direct`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#141413] px-3 py-1.5 text-[11px] font-bold text-[#FACC15] hover:bg-[#2A2A26]"
                    >
                      {isZh ? '立即体验' : 'Try Now'}
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Video Models Grid */}
        <section className="mt-12">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-[#141413]">
              <Film className="h-5 w-5 text-[#CA8A04]" />
              {isZh
                ? `AI 视频模型（${videoModels.length} 款）`
                : `AI Video Models (${videoModels.length})`}
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {videoModels.map((m) => {
              const slug = getModelSlug(m.id);
              return (
                <article
                  key={m.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E7E4DC] bg-white p-5 transition hover:border-[#141413] hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-[#F2EFE8] px-2 py-0.5 font-mono text-[10px] font-bold text-[#5C584F]">
                        {m.vendor}
                      </span>
                      <span className="rounded-md bg-[#FEF9E7] px-2 py-0.5 font-mono text-[11px] font-bold text-[#9A6700]">
                        {m.defaultCredits} {isZh ? '积分起' : 'cr+'}
                      </span>
                    </div>
                    <h3 className="mt-2.5 font-display text-base font-bold text-[#141413]">
                      <Link href={`/models/${slug}`} className="hover:underline">
                        {m.name}
                      </Link>
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5C584F]">
                      {isZh ? m.bestForZh : m.bestFor}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[10px] text-[#7A756A]">
                      <span className="rounded bg-[#FAF9F5] px-2 py-0.5 border border-[#EFECE4]">
                        {m.resolutions.join(' / ')}
                      </span>
                      {m.durations && (
                        <span className="rounded bg-[#FAF9F5] px-2 py-0.5 border border-[#EFECE4]">
                          {m.durations.map((d) => `${d}s`).join(' / ')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#F1EFE8] pt-3">
                    <Link
                      href={`/models/${slug}`}
                      className="text-xs font-bold text-[#5C584F] hover:text-[#141413]"
                    >
                      {isZh ? '查看规格与定价' : 'Specs & Pricing'}
                    </Link>
                    <Link
                      href={`/studio?model=${encodeURIComponent(m.id)}&workflow=direct`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#141413] px-3 py-1.5 text-[11px] font-bold text-[#FACC15] hover:bg-[#2A2A26]"
                    >
                      {isZh ? '立即体验' : 'Try Now'}
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
