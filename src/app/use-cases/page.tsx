import { publishedGuides } from '@/lib/ops/published';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Film, Image as ImageIcon, Layers, Sparkles } from 'lucide-react';
import { TopNav, type NavUserSummary } from '@/components/TopNav';
import { getCurrentUser } from '@/lib/auth';
import { getUserCreditSummary } from '@/lib/billing/credits';
import { getAppBaseUrl } from '@/lib/db';
import { getServerLocale } from '@/lib/i18n/server';
import { localizedGuide, USE_CASE_CATALOG, resolveUseCaseModels } from '@/lib/seo/catalog';
import { MODEL_COUNTS } from '@/lib/ai/model-catalog';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const base = getAppBaseUrl();
  return {
    title: 'AI Visual & Video Workflows — Ecommerce, Ads, Bento & Posters',
    description:
      'Proven AI creative workflows for ecommerce product photography, 4K commercial video ads, Bento spec infographics, Chinese/English brand posters, and 1-click product cutouts.',
    alternates: { canonical: `${base}/use-cases` },
  };
}

export default async function UseCasesIndexPage() {
  const [reviewed, locale, sessionUser] = await Promise.all([
    publishedGuides(),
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

  return (
    <div className="min-h-screen bg-[#F9F8F4]">
      <TopNav user={navUser} />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-[#E7E4DC] bg-white p-7 sm:p-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#F3E1A0] bg-[#FEFCE8] px-3 py-1 font-mono text-[11px] font-bold text-[#9A6700]">
            <Sparkles className="h-3.5 w-3.5" />
            {isZh ? '高转化商业创作场景专题' : 'Commercial Creative Workflows'}
          </div>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#141413] sm:text-4xl">
            {isZh
              ? '按商业场景挑选最佳 AI 模型与工作流'
              : 'Pick the Right AI Workflow & Models for Your Campaign'}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#5C584F]">
            {isZh
              ? `不用盲目试错 ${MODEL_COUNTS.total} 款模型——直接按你的真实商业目标进入对应专题，获取经过验证的模型组合、操作步骤与一键起跑画板。`
              : `Stop guessing across ${MODEL_COUNTS.total} models. Open any commercial use case below for curated model pairings, step-by-step execution formulas, and 1-click Studio launch.`}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          {[...USE_CASE_CATALOG,...reviewed].map((guide) => {
            const uc = localizedGuide(guide, locale);
            const models = resolveUseCaseModels(uc);
            return (
              <Link
                key={uc.slug}
                href={`/use-cases/${uc.slug}`}
                className="group flex flex-col justify-between rounded-3xl border border-[#E7E4DC] bg-white p-6 transition hover:border-[#141413] hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#141413] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#FACC15]">
                      {uc.mediaType === 'video' ? (
                        <Film className="h-3 w-3" />
                      ) : uc.mediaType === 'image' ? (
                        <ImageIcon className="h-3 w-3" />
                      ) : (
                        <Layers className="h-3 w-3" />
                      )}
                      {uc.mediaType.toUpperCase()}
                    </span>
                  </div>
                  <h2 className="mt-3 font-display text-lg font-bold text-[#141413] group-hover:text-[#9A6700]">
                    {isZh ? uc.headlineZh : uc.headlineEn}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-[#5C584F]">
                    {isZh ? uc.descriptionZh : uc.descriptionEn}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {models.map((m) => (
                      <span
                        key={m.id}
                        className="rounded-lg border border-[#EFECE4] bg-[#FAF9F5] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#3D3A33]"
                      >
                        {m.name}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#141413]">
                  <span>{isZh ? '查看完整工作流方案' : 'View Workflow Guide'}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#CA8A04] transition group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
