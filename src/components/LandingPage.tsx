'use client';

import { PlaybookImage } from '@/components/PlaybookImage';
import { studioText } from '@/lib/i18n/ui-extra';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Layers,
  Lightbulb,
  Loader2,
  Palette,
  Sparkles,
  Target,
  Wand2,
} from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';
import { getExtraMessages } from '@/lib/i18n/ui-extra';
import { getV3ExtraI18n } from '@/lib/i18n/v3-i18n';
import type { PlaybookCardData } from '@/components/VisualAgentBoard';

type HeroCase = {
  id: 'matcha' | 'speaker' | 'poster';
  tabEn: string;
  tabZh: string;
  slug: string;
  image: string;
  briefEn: string;
  briefZh: string;
  boardTitleEn: string;
  boardTitleZh: string;
  whyEn: string;
  whyZh: string;
  formulaEn: string;
  formulaZh: string;
  palette: string[];
  deliverablesEn: [string, string, string];
  deliverablesZh: [string, string, string];
  model: string;
  ratio: string;
};

const HERO_CASES: HeroCase[] = [
  {
    id: 'matcha',
    tabEn: 'E-Commerce Hero',
    tabZh: '电商爆款主图',
    slug: 'apple-liquid-glass-bento-product-infographic',
    image: '/playbooks/showcase-bento-matcha.jpg',
    briefEn:
      'Launch visuals for an artisan matcha ceramic set — Apple Liquid Glass Bento infographic + studio hero.',
    briefZh:
      '为一套手工抹茶陶瓷茶具策划上新视觉：Apple 液态玻璃 Bento 卖点图 + 商业主图。',
    boardTitleEn: 'Ceremonial Matcha · Bento & Studio System',
    boardTitleZh: '手工抹茶茶具 · 液态玻璃与棚拍体系',
    whyEn:
      'Translucent frosted tiles separate 4 selling points at a glance while soft studio caustics elevate perceived craft.',
    whyZh:
      '液态毛玻璃网格 3 秒拆分 4 个核心卖点，配合真实光线折射拉升客单价质感。',
    formulaEn: 'Frosted Bento Grid · 2K Native Text · Diffused Daylight',
    formulaZh: '毛玻璃 Bento 网格 · 2K 原生锐利字 · 柔光漫反射',
    palette: ['#F7F5EE', '#2F5233', '#E8B322', '#141413'],
    deliverablesEn: [
      'A · Liquid Glass Bento Spec Card (16:9)',
      'B · Hasselblad Ceramic Studio Hero (4:5)',
      'C · Minimal Editorial Social Cover (3:4)',
    ],
    deliverablesZh: [
      'A · 液态玻璃 Bento 卖点信息图 (16:9)',
      'B · 哈苏质感陶瓷静物主图 (4:5)',
      'C · 社媒极简封面延展卡 (3:4)',
    ],
    model: 'Nano Banana Pro',
    ratio: '16:9',
  },
  {
    id: 'speaker',
    tabEn: 'Luxury Hardware',
    tabZh: '硬件商业大片',
    slug: 'luxury-obsidian-brass-studio-product-photography',
    image: '/playbooks/showcase-obsidian-speaker.jpg',
    briefEn:
      'Studio campaign for a matte obsidian & brushed brass wireless speaker with tactile stone staging.',
    briefZh:
      '为哑光黑曜石拉丝黄铜无线音箱打造哈苏中画幅商业广告视觉与工业材质大片。',
    boardTitleEn: 'Obsidian Audio · Medium-Format Campaign',
    boardTitleZh: '黑曜石音箱 · 中画幅商业视觉方案',
    whyEn:
      'Contrast between porous travertine stone and micro-anodized metal eliminates cheap plastic AI sheen.',
    whyZh:
      '多孔洞石肌理与拉丝阳极氧化金属形成强材质反差，彻底摆脱廉价 AI 塑料感。',
    formulaEn: 'Hasselblad 80mm f/4 · Sculpted Rim Light · PBR Metal Contrast',
    formulaZh: '哈苏 80mm f/4 · 硬朗轮廓光 · PBR 金属石材反差',
    palette: ['#181816', '#C9A15B', '#D9D2C5', '#F9F8F4'],
    deliverablesEn: [
      'A · Travertine Architectural Hero (4:5)',
      'B · Macro Brass Dial Detail Shot (1:1)',
      'C · Exploded Acoustic Cutaway Render (16:9)',
    ],
    deliverablesZh: [
      'A · 洞石建筑感棚拍主图 (4:5)',
      'B · 黄铜旋钮微距材质特写 (1:1)',
      'C · 声学结构爆炸拆解图 (16:9)',
    ],
    model: 'Nano Banana Pro',
    ratio: '4:5',
  },
  {
    id: 'poster',
    tabEn: 'HEX Brand Poster',
    tabZh: '品牌锁色海报',
    slug: 'swiss-international-hex-brand-typography-poster',
    image: '/playbooks/showcase-swiss-poster.jpg',
    briefEn:
      '2026 Design Summit key visual locking exact #E8B322 saffron yellow & matte carbon black typography.',
    briefZh:
      '为 2026 设计峰会策划主视觉海报，严格锁定 #E8B322 藏红花黄与碳黑瑞士网格排版。',
    boardTitleEn: 'Visual Architecture 2026 · Swiss Poster Series',
    boardTitleZh: 'Visual Architecture 2026 · 瑞士网格海报',
    whyEn:
      'Strict 12-column Swiss asymmetry + exact HEX tokens deliver print-ready brand consistency across channels.',
    whyZh:
      '严格 12 栏瑞士非对称网格叠加精准 HEX 色码，跨渠道输出零色差品牌主视觉。',
    formulaEn: '12-Col Swiss Grid · Exact HEX Lock · Quoted Display Type',
    formulaZh: '12 栏瑞士网格 · 精准 HEX 锁色 · 双引号锁定主标题',
    palette: ['#E8B322', '#141413', '#F5F2EB', '#8E897E'],
    deliverablesEn: [
      'A · Primary Saffron Key Poster (3:4)',
      'B · Dark Obsidian Keynote Banner (16:9)',
      'C · Modular Event Badge System (1:1)',
    ],
    deliverablesZh: [
      'A · 藏红花黄核心主海报 (3:4)',
      'B · 深黑发布横幅头图 (16:9)',
      'C · 模块化社媒倒计时卡片 (1:1)',
    ],
    model: 'Nano Banana 2.1',
    ratio: '3:4',
  },
];

const QUICK_CHIPS = [
  {
    labelEn: 'Matcha Bento E-Commerce',
    labelZh: '抹茶茶具 Bento 主图',
    missionEn:
      'Create a full e-commerce launch visual board for an artisan matcha ceramic set: Liquid Glass Bento spec infographic, luxury studio hero, and social cover.',
    missionZh:
      '我要为一套手工抹茶陶瓷茶具做全套上新视觉（液态玻璃 Bento 卖点图 + 棚拍主图 + 社媒封面），请检索知识库并在画板上规划 3 个差异化方向。',
  },
  {
    labelEn: 'Luxury Hardware Campaign',
    labelZh: '高端硬件棚拍大片',
    missionEn:
      'Direct a Hasselblad medium-format commercial campaign and exploded technical render for a matte obsidian & brushed brass wireless speaker.',
    missionZh:
      '我的产品是哑光黑曜石拉丝黄铜无线音箱，想拍出哈苏中画幅商业广告大片和爆炸拆解图，请在画板上规划 3 个视觉方向。',
  },
  {
    labelEn: 'HEX-Locked Brand Poster',
    labelZh: 'HEX 精准锁色海报',
    missionEn:
      'Design a Swiss International typography poster series for Visual Architecture 2026 locking #E8B322 saffron yellow and #141413 carbon black.',
    missionZh:
      '我要为 2026 设计峰会做品牌海报，严格锁定 #E8B322 藏红花黄与碳黑配色，标题 "VISUAL ARCHITECTURE 2026"，请铺出 3 套平面方案。',
  },
  {
    labelEn: 'Film Founder Portrait',
    labelZh: '胶片感创始人人像',
    missionEn:
      'Plan a zero-plastic Kodak Portra 400 golden-hour editorial portrait set for a studio founder website and press kit.',
    missionZh:
      '我想做一组完全去 AI 塑料感、像 Kodak Portra 400 胶片实拍的创始人官网与社媒人像视觉，请给出拍摄准备清单和 3 个场景方向。',
  },
];

const VERTICAL_FILTERS = [
  { id: 'all', en: 'All Verticals', zh: '全部垂类' },
  { id: 'ecommerce', en: 'E-Commerce', zh: '电商主图' },
  { id: '3d-product', en: '3D & Hardware', zh: '3D 硬件' },
  { id: 'brand-poster', en: 'Brand Poster', zh: '品牌海报' },
  { id: 'portrait-photo', en: 'Editorial Portrait', zh: '纪实人像' },
  { id: 'creative-art', en: 'Creative World', zh: '创意场景' },
];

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

  const [heroMission, setHeroMission] = useState('');
  const [launching, setLaunching] = useState(false);
  const [activeCaseId, setActiveCaseId] = useState<string>('matcha');
  const [activeVertical, setActiveVertical] = useState<string>('all');

  const activeCase =
    HERO_CASES.find((c) => c.id === activeCaseId) || HERO_CASES[0];

  const translated = !isZh && locale !== 'en';
  const example = (field: 'Title' | 'Why' | 'Task' | 'Set') =>
    studioText(locale, `${activeCase.id}${field}`);
  const quickKeys = ['matcha', 'speaker', 'poster', 'portrait'] as const;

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
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-[#E7E4DC] dot-grid">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#F9F8F4]/35 via-[#F9F8F4]/75 to-[#F9F8F4]" />

        <div className="relative mx-auto max-w-[1320px] px-4 pb-10 pt-6 sm:pb-16 sm:px-6 sm:pt-16 lg:pb-24 lg:pt-20">
          {/* Top Eyebrow */}
          <div className="mx-auto flex max-w-5xl flex-col items-center text-center">
            <Link
              href="/playbooks"
              className="group mb-4 inline-flex max-w-full items-center gap-2 rounded-full border border-[#E7E4DC] bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#3D3A33] shadow-xs transition hover:border-[#141413] sm:mb-6 sm:text-xs"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
              <span className="text-balance">
                {t.landing.eyebrowPrefix} {totalPlaybooksCount} {t.landing.eyebrowSuffix}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#CA8A04] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>

            <h1 className="text-balance font-display text-[clamp(1.625rem,7.6vw,2.25rem)] font-bold leading-[1.15] tracking-[-0.03em] text-[#141413] sm:text-5xl sm:leading-[1.08] lg:text-[58px]">
              {t.landing.heroLine1}
              <br />
              {t.landing.heroLine2Pre}{' '}
              <span className="relative box-decoration-clone bg-[linear-gradient(transparent_70%,#FEF08A_70%,#FEF08A_94%,transparent_94%)] sm:inline-block sm:bg-none">
                <span className="relative z-10">{t.landing.heroHighlight}</span>
                <span className="absolute inset-x-0 bottom-1 hidden sm:block -z-0 h-2.5 rounded-sm bg-[#FEF08A] sm:bottom-1.5 sm:h-3" />
              </span>
              {t.landing.heroLine2Post ? ` ${t.landing.heroLine2Post}` : ''}
            </h1>

            <p className="mt-4 max-w-2xl text-[13.5px] leading-relaxed text-[#5C584F] sm:mt-5 sm:text-base">
              {t.landing.heroSub}
            </p>

            {/* Interactive Hero Studio Launcher */}
            <form
              onSubmit={handleSubmit}
              className="mt-5 w-full max-w-3xl rounded-2xl border-2 border-[#141413] bg-white p-2 shadow-[0_20px_50px_-24px_rgba(20,20,19,0.28)] sm:mt-8"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="flex flex-1 items-center gap-2.5 px-3 py-2 sm:py-1.5">
                  <Sparkles className="h-4.5 w-4.5 shrink-0 text-[#CA8A04]" />
                  <input
                    value={heroMission}
                    onChange={(e) => setHeroMission(e.target.value)}
                    placeholder={t.landing.inputPlaceholder}
                    className="min-w-0 w-full bg-transparent text-base text-[#141413] placeholder:text-[#8E897E] focus:outline-none sm:text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={launching}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#141413] px-5 text-xs font-bold text-white transition hover:bg-[#2A2A26] disabled:opacity-75 sm:h-auto sm:py-3"
                >
                  {launching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FACC15]" />
                  ) : (
                    <Wand2 className="h-3.5 w-3.5 text-[#FACC15]" />
                  )}
                  <span>{t.landing.launchBtn}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>

            {/* Quick-Launch Chips */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <span className="text-[11px] font-semibold text-[#7A756A]">
                {t.landing.tryBrief}
              </span>
              {QUICK_CHIPS.map((chip, i) => (
                <button
                  key={chip.labelEn}
                  type="button"
                  onClick={() =>
                    launchMission(translated ? studioText(locale, `${quickKeys[i]}Task`) : isZh ? chip.missionZh : chip.missionEn)
                  }
                  className="inline-flex min-h-[36px] items-center rounded-full border border-[#DFDCD2] bg-white/90 px-3.5 py-1.5 text-[11.5px] font-semibold text-[#4E4A42] transition hover:border-[#141413] hover:text-[#141413]"
                >
                  {translated ? studioText(locale, `${quickKeys[i]}Title`) : isZh ? chip.labelZh : chip.labelEn}
                </button>
              ))}
            </div>
          </div>

          {/* LIVE INTERACTIVE BOARD PREVIEW WINDOW */}
          <div className="mt-12 rounded-3xl border border-[#DFDCD2] bg-white p-3 shadow-[0_32px_80px_-34px_rgba(20,20,19,0.22)] sm:p-5">
            {/* Faux Studio Window Header + Case Switcher */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE4] pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E5E2D9]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E5E2D9]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E5E2D9]" />
                </div>
                <span className="rounded-md bg-[#FAF9F5] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#666259] border border-[#E7E4DC]">
                  aiimagevideo.io/studio
                </span>
                <span className="hidden text-xs font-bold text-[#141413] sm:inline">
                  {translated ? example('Title') : isZh ? activeCase.boardTitleZh : activeCase.boardTitleEn}
                </span>
              </div>

              <div className="no-scrollbar flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] p-1 sm:flex-wrap">
                {HERO_CASES.map((c) => {
                  const active = c.id === activeCase.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setActiveCaseId(c.id)}
                      className={`inline-flex min-h-[34px] shrink-0 whitespace-nowrap items-center rounded-lg px-3 py-1.5 text-[11.5px] font-semibold transition sm:min-h-0 sm:py-1 ${
                        active
                          ? 'bg-[#141413] text-[#FACC15]'
                          : 'text-[#5C584F] hover:text-[#141413]'
                      }`}
                    >
                      {translated ? studioText(locale, `${c.id}Title`) : isZh ? c.tabZh : c.tabEn}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3-Zone Spatial Board Preview */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Left Column: Mission + Strategy Tear-Sheet */}
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] p-4 lg:col-span-5">
                <div className="space-y-3.5">
                  <div className="rounded-xl border border-[#E7E4DC] bg-white p-3">
                    <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#9A6700]">
                      <Target className="h-3.5 w-3.5" />
                      {studioText(locale, 'input')}
                    </div>
                    <p className="text-xs font-semibold leading-relaxed text-[#141413]">
                      “{translated ? example('Task') : isZh ? activeCase.briefZh : activeCase.briefEn}”
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#E7E4DC] bg-white p-3.5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#141413]">
                        <Lightbulb className="h-3.5 w-3.5 text-[#CA8A04]" />
                        {studioText(locale, 'strategy')}
                      </span>
                      <span className="rounded bg-[#FEF9E7] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#9A6700]">
                        {activeCase.model}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#4E4A42]">
                      {translated ? example('Why') : isZh ? activeCase.whyZh : activeCase.whyEn}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {activeCase.palette.map((hex) => (
                        <span
                          key={hex}
                          className="inline-flex items-center gap-1 rounded-md border border-[#E7E4DC] bg-[#FAF9F5] px-1.5 py-0.5 font-mono text-[10px] text-[#3D3A33]"
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full border border-black/10"
                            style={{ backgroundColor: hex }}
                          />
                          {hex}
                        </span>
                      ))}
                    </div>

                    <div className="mt-3 border-t border-[#F1EFE8] pt-2.5 font-mono text-[10.5px] text-[#666259]">
                      {translated ? ['Bento · 2K', 'Hasselblad · 80mm f/4', 'HEX · #E8B322'][HERO_CASES.indexOf(activeCase)] : isZh ? activeCase.formulaZh : activeCase.formulaEn}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E7E4DC] bg-white p-3">
                    <div className="mb-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#666259]">
                      {studioText(locale, 'directions')}
                    </div>
                    <ul className="space-y-1.5 text-xs text-[#2B2924]">
                      {(translated ? example('Set').split('/') : isZh
                        ? activeCase.deliverablesZh
                        : activeCase.deliverablesEn
                      ).map((line, i) => (
                        <li key={line} className="flex items-center gap-2">
                          <CheckCircle2
                            className={`h-3.5 w-3.5 shrink-0 ${
                              i === 0 ? 'text-[#CA8A04]' : 'text-emerald-600'
                            }`}
                          />
                          <span className={i === 0 ? 'font-bold' : ''}>
                            {line}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Link
                    href={`/studio?playbook=${encodeURIComponent(activeCase.slug)}`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#141413] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#2A2A26]"
                  >
                    <Wand2 className="h-3.5 w-3.5 text-[#FACC15]" />
                    {studioText(locale, 'open')}
                  </Link>
                  <Link
                    href={`/playbooks/${activeCase.slug}`}
                    className="inline-flex items-center justify-center rounded-xl border border-[#DFDCD2] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#141413] hover:border-[#141413]"
                  >
                    {studioText(locale, 'teardown')}
                  </Link>
                </div>
              </div>

              {/* Right Column: Rendered 2K Showcase Output */}
              <div className="relative overflow-hidden rounded-2xl border border-[#E7E4DC] bg-[#141413] lg:col-span-7">
                <img
                  src={activeCase.image}
                  alt={translated ? example('Title') : isZh ? activeCase.boardTitleZh : activeCase.boardTitleEn}
                  className="h-full max-h-[470px] w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-4 text-white">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FACC15] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#141413]">
                      2K STUDIO RENDER · {activeCase.ratio}
                    </span>
                    <p className="mt-1.5 text-xs font-semibold text-white/95">
                      {translated ? example('Title') : isZh ? activeCase.boardTitleZh : activeCase.boardTitleEn}
                    </p>
                  </div>
                  <Link
                    href={`/studio?playbook=${encodeURIComponent(activeCase.slug)}`}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white hover:text-[#141413]"
                  >
                    {studioText(locale, 'remixStudio')}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: HOW IT WORKS (ARCHITECTURAL 3-PILLAR GRID) */}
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
                    <span className="font-mono text-xs font-bold text-[#A59F91]">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#141413]">
                    {studioText(locale, (['library','spatial','oneClick'] as const)[index])}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#5C584F] sm:text-[13px]">
                    {studioText(locale, (['libraryDesc','spatialDesc','oneClickDesc'] as const)[index])}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: CURATED STUDIO SHOWCASE WALL (REAL GENERATED OUTPUTS) */}
      <section className="border-y border-[#E7E4DC] bg-white py-16 lg:py-22">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#9A6700]">
                {t.landing.galleryEyebrow}
              </span>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#141413] sm:text-4xl">
                {t.landing.galleryTitle}
              </h2>
            </div>

            <div className="no-scrollbar -mx-1 flex flex-nowrap gap-1.5 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
              {VERTICAL_FILTERS.map((v) => {
                const active = activeVertical === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setActiveVertical(v.id)}
                    className={`inline-flex min-h-[36px] shrink-0 whitespace-nowrap items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-[#141413] bg-[#141413] text-[#FACC15]'
                        : 'border-[#E7E4DC] bg-[#FAF9F5] text-[#4E4A42] hover:border-[#141413]'
                    }`}
                  >
                    {exploreTx.verticals[v.id] || (isZh ? v.zh : v.en)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredShowcase.map((pb) => {
              const img = pb.previewImageUrl || pb.referenceImageUrl;
              return (
                <article
                  key={pb.slug}
                  className="studio-card group flex flex-col overflow-hidden rounded-3xl"
                >
                  <Link href={`/playbooks/${pb.slug}`} className="block">
                    <div className="relative aspect-[4/3] overflow-hidden bg-[#EFECE4]">
                      {img && (
                        <PlaybookImage
                          src={img}
                          alt={pb.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                      )}
                      <div className="absolute left-3 top-3 rounded-full bg-[#141413]/85 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#FACC15] backdrop-blur-xs">
                        {exploreTx.verticals[pb.vertical] || pb.vertical}
                      </div>
                      <div className="absolute right-3 top-3 rounded-full bg-white/92 px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-[#141413]">
                        {pb.qualityScore}/100
                      </div>
                    </div>
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="mb-2 flex flex-wrap gap-1.5">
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
                      <h3 className="font-display text-base font-bold leading-snug text-[#141413] group-hover:text-[#9A6700]">
                        {isZh ? pb.titleZh || pb.title : pb.title}
                      </h3>
                    </Link>

                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#666259]">
                      {pb.summary}
                    </p>

                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#F1EFE8] pt-3.5 text-xs">
                      <Link
                        href={`/playbooks/${pb.slug}`}
                        className="inline-flex min-h-[36px] items-center rounded-lg px-2 py-1.5 font-semibold text-[#5C584F] hover:bg-[#FAF9F5] hover:text-[#141413]"
                      >
                        {exploreTx.readReport}
                      </Link>
                      <Link
                        href={`/studio?playbook=${encodeURIComponent(pb.slug)}`}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#141413] px-3.5 py-1.5 text-xs font-bold text-[#FACC15] hover:bg-[#2A2A26]"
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
              <div className="font-display text-sm font-bold text-[#141413]">
                AIImageVideo
              </div>
              <p className="mt-2 leading-relaxed text-[#7A756A]">
                {t.landing.footerTagline}
              </p>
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
