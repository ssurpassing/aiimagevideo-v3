import { MODEL_COUNTS } from '@/lib/ai/model-catalog';

export type BillingMode = 'subscription' | 'one-time';

export type PlanSpec = {
  id: string;
  tier: 'basic' | 'standard' | 'pro' | 'pack-starter' | 'pack-creator' | 'pack-studio';
  mode: BillingMode;
  name: string;
  nameZh: string;
  productName: string;
  priceCents: number;
  interval: 'month' | 'year' | 'one_time';
  credits: number;
  /** 0 means never expires (used for one-time credit top-up packs) */
  validDays: number;
  badge?: string;
  badgeZh?: string;
  featured?: boolean;
  /** Displayed equivalent monthly rate on yearly cards */
  monthlyEquivalentCents?: number;
  savingsPercent?: number;
  features: string[];
  featuresZh: string[];
};

/**
 * Subscription plans (3 tiers × Monthly / Yearly, starting at $15/mo).
 * Yearly = Pay for 10 months, get 12 months (Save 17%), maintaining 3.0×–3.67× gross margin across all tiers.
 * Existing legacy subscribers in Stripe/DB automatically keep their grandfathered price & renewal credits.
 */
export const SUBSCRIPTION_PLANS: PlanSpec[] = [
  // ---------- MONTHLY ----------
  {
    id: 'basic-monthly',
    tier: 'basic',
    mode: 'subscription',
    name: 'Basic',
    nameZh: '基础版 Basic',
    productName: 'Basic Monthly',
    priceCents: 1500,
    interval: 'month',
    credits: 900,
    validDays: 30,
    features: [
      '900 monthly credits (~128 Nano Banana 3 2K visuals or ~52 Veo 3.1 Lite videos)',
      'Unlimited AI Creative Director planning & Explore Playbook remixing',
      'Direct Generate + Reference Role Locking (Subject / Style / First Frame)',
      'Commercial-ready 2K/4K/8K downloads & My Assets Library',
    ],
    featuresZh: [
      '每月 900 积分（约可生成 128 张 Nano Banana 3 2K 大图或 52 条 Veo 3.1 Lite 视频）',
      'AI 创意总监不限次对话策划、全网调研与灵感广场做同款',
      '支持直接生成 + 参考图用途锁定（主体 / 风格 / 视频首尾帧）',
      '2K/4K/8K 无水印商用下载与「我的作品」资产库',
    ],
  },
  {
    id: 'standard-monthly',
    tier: 'standard',
    mode: 'subscription',
    name: 'Standard',
    nameZh: '标准版 Standard',
    productName: 'Standard Monthly',
    priceCents: 4900,
    interval: 'month',
    credits: 3000,
    validDays: 30,
    badge: 'Most Popular',
    badgeZh: '最受欢迎',
    featured: true,
    features: [
      '3,000 monthly credits (~428 Nano Banana 3 2K visuals or ~176 Veo 3.1 Lite videos)',
      `Full access to all ${MODEL_COUNTS.total} flagship models incl. Kling 4.0, HappyWan, Seedream 5.5 & GPT Image 2.6`,
      'Background Webhook video rendering + 30-day video storage',
      'Multi-turn brand & product consistency workflows + version comparison',
    ],
    featuresZh: [
      '每月 3,000 积分（约可生成 428 张 Nano Banana 3 2K 大图或 176 条 Veo 3.1 Lite 视频）',
      `畅享全部 ${MODEL_COUNTS.total} 款最新旗舰模型（含 Kling 4.0、HappyWan、Seedream 5.5、GPT Image 2.6）`,
      '后台异步 Webhook 视频渲染 + 视频保留 30 天',
      '多轮品牌/商品视觉一致性工作流与多版本拖动对比',
    ],
  },
  {
    id: 'pro-monthly',
    tier: 'pro',
    mode: 'subscription',
    name: 'Pro',
    nameZh: '专业版 Pro',
    productName: 'Pro Monthly',
    priceCents: 9900,
    interval: 'month',
    credits: 6000,
    validDays: 30,
    badge: 'Studio Power',
    badgeZh: '重度创作 / 团队',
    features: [
      '6,000 monthly credits (~857 Nano Banana 3 2K visuals or ~352 Veo 3.1 Lite videos)',
      'Priority concurrent queue for 4K commercial video batches & Kling 4.0 cinema ads',
      '4K/8K print exports, 1-click Recraft cutouts & Topaz 4K upscaling',
      'Priority support & custom brand playbook setup',
    ],
    featuresZh: [
      '每月 6,000 积分（约可生成 857 张 Nano Banana 3 2K 大图或 352 条 Veo 3.1 Lite 视频）',
      '高并发任务队列，轻松应对 4K 商业视频批量渲染与 Kling 4.0 电影大片',
      '支持 4K/8K 印刷级导出、一键无损抠图与 Topaz 4K 超清放大',
      '优先客服响应与定制化商业玩法模板支持',
    ],
  },

  // ---------- YEARLY (Pay 10 months, get 12 months — Save 17%) ----------
  {
    id: 'basic-yearly',
    tier: 'basic',
    mode: 'subscription',
    name: 'Basic',
    nameZh: '基础版 Basic',
    productName: 'Basic Yearly',
    priceCents: 15000,
    monthlyEquivalentCents: 1250,
    savingsPercent: 17,
    interval: 'year',
    credits: 10800,
    validDays: 365,
    badge: '2 Months Free',
    badgeZh: '买10送2 · 省17%',
    features: [
      '10,800 yearly credits granted upfront (900/mo × 12, valid through the annual billing period)',
      'Only $12.50/mo billed annually — save $30 every year',
      'Unlimited AI Creative Director planning, Direct Generate & Reference Locking',
      'Commercial-ready 2K/4K/8K downloads & My Assets Library',
    ],
    featuresZh: [
      '一次性发放 10,800 积分（相当于每月 900 积分 × 12，全年通用有效）',
      '折合仅 $12.50 / 月，比月付立省 $30 / 年',
      'AI 创意总监不限次策划、直接生成与参考图角色锁定',
      '2K/4K/8K 无水印商用下载与「我的作品」资产库',
    ],
  },
  {
    id: 'standard-yearly',
    tier: 'standard',
    mode: 'subscription',
    name: 'Standard',
    nameZh: '标准版 Standard',
    productName: 'Standard Yearly',
    priceCents: 49000,
    monthlyEquivalentCents: 4083,
    savingsPercent: 17,
    interval: 'year',
    credits: 36000,
    validDays: 365,
    badge: 'Best Value · -17%',
    badgeZh: '最具性价比 · 省17%',
    featured: true,
    features: [
      '36,000 yearly credits granted upfront (3,000/mo × 12, valid through the annual billing period)',
      'Only $40.83/mo billed annually — save $98 every year',
      `Full access to all ${MODEL_COUNTS.total} flagship Image & 4K Video models with 30-day video storage`,
      'Multi-turn brand consistency workflows + version history comparison',
    ],
    featuresZh: [
      '一次性发放 36,000 积分（相当于每月 3,000 积分 × 12，旺季随心用不浪费）',
      '折合仅 $40.83 / 月，比月付立省 $98 / 年',
      `畅享全部 ${MODEL_COUNTS.total} 款生图与 4K 视频模型 + 视频保留 30 天`,
      '多轮品牌视觉一致性工作流与多版本对比恢复',
    ],
  },
  {
    id: 'pro-yearly',
    tier: 'pro',
    mode: 'subscription',
    name: 'Pro',
    nameZh: '专业版 Pro',
    productName: 'Pro Yearly',
    priceCents: 99000,
    monthlyEquivalentCents: 8250,
    savingsPercent: 17,
    interval: 'year',
    credits: 72000,
    validDays: 365,
    badge: 'Save $198/yr',
    badgeZh: '立省 $198 / 年',
    features: [
      '72,000 yearly credits granted upfront (6,000/mo × 12, valid through the annual billing period)',
      'Only $82.50/mo billed annually — built for agencies & high-volume brands',
      'Priority concurrent video queue, 4K/8K print exports & Topaz upscaling',
      'Dedicated priority support & custom commercial playbook requests',
    ],
    featuresZh: [
      '一次性发放 72,000 积分（相当于每月 6,000 积分 × 12，全年灵活支配）',
      '折合仅 $82.50 / 月，比月付立省 $198 / 年，适合电商团队与代理商',
      '高并发视频队列、4K/8K 印刷级导出、一键抠图与 Topaz 超清放大',
      '专属优先支持与定制化商业玩法模板需求',
    ],
  },
];

/**
 * One-Time Credit Top-Up Packs (No auto-renewal, credits NEVER expire).
 * Consumed strictly AFTER expiring monthly/yearly subscription credits (FIFO nulls-last).
 */
export const CREDIT_PACKS: PlanSpec[] = [
  {
    id: 'pack-starter-800',
    tier: 'pack-starter',
    mode: 'one-time',
    name: 'Starter Pack',
    nameZh: '轻量体验包',
    productName: 'Credit Pack · 800 Credits',
    priceCents: 1500,
    interval: 'one_time',
    credits: 800,
    validDays: 0,
    features: [
      '800 credits · One-time payment, no subscription',
      'Never expires — use anytime at your own pace',
      '~114 Nano Banana 3 2K images or ~47 Veo 3.1 Lite videos',
    ],
    featuresZh: [
      '800 积分 · 一次性买断，无自动续费',
      '永久有效不过期，随时按需使用',
      '约可生成 114 张 Nano Banana 3 2K 图或 47 条 Veo 3.1 Lite 视频',
    ],
  },
  {
    id: 'pack-creator-2200',
    tier: 'pack-creator',
    mode: 'one-time',
    name: 'Creator Pack',
    nameZh: '创作加油包',
    productName: 'Credit Pack · 2,200 Credits',
    priceCents: 3900,
    interval: 'one_time',
    credits: 2200,
    validDays: 0,
    badge: 'Popular Top-up',
    badgeZh: '热门充值',
    featured: true,
    features: [
      '2,200 credits · One-time payment, no subscription',
      'Never expires — stacks cleanly with active subscriptions',
      '~314 Nano Banana 3 2K images or ~129 Veo 3.1 Lite videos',
    ],
    featuresZh: [
      '2,200 积分 · 一次性买断，无自动续费',
      '永久有效不过期，可与月/年订阅叠加（优先扣即将到期积分）',
      '约可生成 314 张 Nano Banana 3 2K 图或 129 条 Veo 3.1 Lite 视频',
    ],
  },
  {
    id: 'pack-studio-6000',
    tier: 'pack-studio',
    mode: 'one-time',
    name: 'Studio Pack',
    nameZh: '商业大包',
    productName: 'Credit Pack · 6,000 Credits',
    priceCents: 9900,
    interval: 'one_time',
    credits: 6000,
    validDays: 0,
    badge: 'Lowest Pack Rate',
    badgeZh: '单价最省',
    features: [
      '6,000 credits · One-time payment, no subscription',
      'Never expires — ideal for campaign launches & 4K video bursts',
      '~857 Nano Banana 3 2K images or ~352 Veo 3.1 Lite videos',
    ],
    featuresZh: [
      '6,000 积分 · 一次性买断，无自动续费',
      '永久有效不过期，适合大促上新或 4K 视频集中出片',
      '约可生成 857 张 Nano Banana 3 2K 图或 352 条 Veo 3.1 Lite 视频',
    ],
  },
];

export const PLANS: PlanSpec[] = [...SUBSCRIPTION_PLANS, ...CREDIT_PACKS];
