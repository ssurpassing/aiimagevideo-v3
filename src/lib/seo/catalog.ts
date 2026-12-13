import { storeText, studioText } from '@/lib/i18n/ui-extra';
import type { Locale } from '@/lib/i18n/locale';
import {
  MODEL_CATALOG,
  getAllowedDurationsForModel,
  getModelDefinition,
  normalizeMediaParams,
  type ModelDefinition,
} from '@/lib/ai/model-catalog';

export function isStagingHost(baseUrl?: string | null): boolean {
  const raw = (baseUrl || process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || '').trim();
  if (!raw) return false;
  try {
    const host = new URL(raw).hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.startsWith('v3.') ||
      host.startsWith('staging.') ||
      host.startsWith('dev.') ||
      host.endsWith('.vercel.app')
    );
  } catch {
    return false;
  }
}

export function getModelSlug(modelId: string): string {
  return modelId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const SLUG_TO_MODEL = new Map<string, ModelDefinition>(
  MODEL_CATALOG.map((m) => [getModelSlug(m.id), m])
);

export function getModelBySlug(slug: string): ModelDefinition | null {
  const clean = slug.trim().toLowerCase();
  return SLUG_TO_MODEL.get(clean) || null;
}

export type SeoFaqItem = {
  qEn: string;
  aEn: string;
  qZh: string;
  aZh: string;
};

export function buildModelSeoMeta(def: ModelDefinition) {
  const isVideo = def.mediaType === 'video';
  const maxRes = def.resolutions[def.resolutions.length - 1] || def.defaultResolution;
  const maxDur = def.durations?.[def.durations.length - 1];

  const titleEn = isVideo
    ? `${def.name} AI Video Generator (${maxRes}) — Pricing, Prompts & Studio`
    : `${def.name} AI Image Generator (${maxRes}) — Specs, Prompts & Studio`;

  const titleZh = isVideo
    ? `${def.name} AI 视频生成（最高 ${maxRes}）— 规格、积分与在线创作`
    : `${def.name} AI 生图模型（最高 ${maxRes}）— 规格、提示词与在线出图`;

  const descriptionEn = isVideo
    ? `Generate commercial ${maxRes} AI videos with ${def.name} by ${def.vendor}. ${def.bestFor}. Starting from ${def.defaultCredits} credits with direct generation or AI Creative Director planning.`
    : `Create studio-grade ${maxRes} visuals with ${def.name} by ${def.vendor}. ${def.bestFor}. Starting from ${def.defaultCredits} credits in AIImageVideo Studio.`;

  const descriptionZh = isVideo
    ? `在线使用 ${def.vendor} ${def.name} 生成最高 ${maxRes} 商业 AI 视频：${def.bestForZh}。低至 ${def.defaultCredits} 积分起，支持直接生成与 AI 创意总监策划。`
    : `在线使用 ${def.vendor} ${def.name} 生成最高 ${maxRes} 商业视觉与电商主图：${def.bestForZh}。低至 ${def.defaultCredits} 积分起，支持直接出图与多方案策划。`;

  const pricingRows: Array<{
    resolution: string;
    durationLabelEn: string;
    durationLabelZh: string;
    credits: number;
  }> = [];

  for (const res of def.resolutions) {
    if (isVideo) {
      const allowedDurs = getAllowedDurationsForModel(def, res);
      if (def.flatDurationPricing) {
        const norm = normalizeMediaParams(def.id, { resolution: res, durationSec: allowedDurs[0] });
        pricingRows.push({
          resolution: res,
          durationLabelEn: `${allowedDurs.join(' / ')}s (flat per video)`,
          durationLabelZh: `${allowedDurs.join(' / ')} 秒（按条计费）`,
          credits: norm.credits,
        });
      } else {
        for (const dur of allowedDurs) {
          const norm = normalizeMediaParams(def.id, { resolution: res, durationSec: dur });
          pricingRows.push({
            resolution: res,
            durationLabelEn: `${dur}s`,
            durationLabelZh: `${dur} 秒`,
            credits: norm.credits,
          });
        }
      }
    } else {
      const norm = normalizeMediaParams(def.id, { resolution: res });
      pricingRows.push({
        resolution: res,
        durationLabelEn: 'Single Image',
        durationLabelZh: '单张高清图',
        credits: norm.credits,
      });
    }
  }

  const faqs: SeoFaqItem[] = [
    {
      qEn: `What is ${def.name} best used for?`,
      aEn: `${def.name} (by ${def.vendor}) excels at: ${def.bestFor}. Inside AIImageVideo V3 you can run it in 1-click Direct Generate mode or let our AI Creative Director compose a full campaign board first.`,
      qZh: `${def.name} 最适合用来做什么？`,
      aZh: `${def.vendor} 推出的 ${def.name} 最擅长：${def.bestForZh}。在 AIImageVideo V3 中，你可以一键「直接生成」，也可以先让 AI 创意总监帮你调研竞品并规划多套方案再渲染。`,
    },
    {
      qEn: `How many credits does ${def.name} cost?`,
      aEn: `${def.name} starts at ${def.defaultCredits} credits (${def.defaultResolution}${def.defaultDurationSec ? `, ${def.defaultDurationSec}s` : ''}) and scales transparently by resolution${isVideo && !def.flatDurationPricing ? ' and duration' : ''}. Failed upstream tasks are refunded automatically.`,
      qZh: `使用 ${def.name} 需要消耗多少积分？`,
      aZh: `${def.name} 默认规格（${def.defaultResolution}${def.defaultDurationSec ? ` · ${def.defaultDurationSec} 秒` : ''}）仅需 ${def.defaultCredits} 积分起，按所选画质${isVideo && !def.flatDurationPricing ? '与时长' : ''}实时透明计费；如遇上游渲染失败系统自动全额退还积分。`,
    },
    {
      qEn: `Does ${def.name} support reference images or image-to-${isVideo ? 'video' : 'image'}?`,
      aEn: !def.supportsTextToMedia
        ? `${def.name} is an image-driven model — upload at least 1 source photo (supports Subject Lock, First Frame, Style, or Composition roles) before rendering.`
        : def.supportsImageToMedia
          ? `Yes! ${def.name} supports both text-to-${isVideo ? 'video' : 'image'} and reference-guided generation. You can tag uploaded images as Subject Lock, Style Ref, Composition, or First/Last Frame.`
          : `${def.name} is optimized for pure text-to-${isVideo ? 'video' : 'image'} generation.`,
      qZh: `${def.name} 支持上传参考图或图生${isVideo ? '视频' : '图'}吗？`,
      aZh: !def.supportsTextToMedia
        ? `${def.name} 属于必传图模型，需要先在画板上传 1 张商品或原图参考照片即可直接生成。`
        : def.supportsImageToMedia
          ? `支持！${def.name} 同时支持文生与参考图生，并且支持为参考图指定「主体锁定 / 风格参考 / 构图参考 / 视频首尾帧」等用途标签。`
          : `${def.name} 专注纯文本提示词生成。`,
    },
    {
      qEn: `What aspect ratios and resolutions does ${def.name} support?`,
      aEn: `${def.name} supports resolutions ${def.resolutions.join(', ')}${maxDur ? ` (up to ${maxDur}s)` : ''} and aspect ratios ${def.aspectRatios.join(', ')}.`,
      qZh: `${def.name} 支持哪些分辨率和画面比例？`,
      aZh: `${def.name} 支持 ${def.resolutions.join(' / ')} 分辨率${maxDur ? `（最长 ${maxDur} 秒）` : ''}，以及 ${def.aspectRatios.join('、')} 画幅比例。`,
    },
  ];

  return {
    slug: getModelSlug(def.id),
    titleEn,
    titleZh,
    descriptionEn,
    descriptionZh,
    maxRes,
    maxDur,
    pricingRows,
    faqs,
  };
}

export type UseCaseSeoDef = {
  slug: string;
  verticals: string[];
  mediaType: 'image' | 'video' | 'mixed';
  titleEn: string;
  titleZh: string;
  headlineEn: string;
  headlineZh: string;
  descriptionEn: string;
  descriptionZh: string;
  recommendedModelIds: string[];
  starterPromptEn: string;
  starterPromptZh: string;
  stepsEn: string[];
  stepsZh: string[];
  faqs: SeoFaqItem[];
};

export function storefront(store: 'amazon' | 'shopify', locale: Locale = 'en'): UseCaseSeoDef {
  const en = storeText(locale, store);
  const zh = storeText('zh', store);
  const key = store === 'amazon' ? 'commercial5' : 'commercial6';
  return {
    slug: store === 'amazon' ? 'amazon-listing-image-generator' : 'shopify-product-photography',
    verticals: store === 'amazon' ? ['social-media','ecommerce'] : ['3d-product','ecommerce'],
    mediaType: 'image',
    titleEn: en.title, titleZh: zh.title, headlineEn: en.title, headlineZh: zh.title,
    descriptionEn: en.description, descriptionZh: zh.description,
    recommendedModelIds: ['nano-banana-3','flux-3/klein','seedream/5-5'],
    starterPromptEn: studioText(locale,key), starterPromptZh: studioText('zh',key),
    stepsEn: en.steps, stepsZh: zh.steps,
    faqs: [{qEn: en.question, aEn: en.answer, qZh: zh.question, aZh: zh.answer}],
  };
}

export function localizedGuide(uc: UseCaseSeoDef, locale: Locale) {
  if (uc.slug === 'amazon-listing-image-generator') return storefront('amazon',locale);
  if (uc.slug === 'shopify-product-photography') return storefront('shopify',locale);
  return uc;
}

export const USE_CASE_CATALOG: UseCaseSeoDef[] = [
  {
    slug: 'ecommerce-product-photography',
    verticals: ['ecommerce', '3d-product'],
    mediaType: 'image',
    titleEn: 'AI Ecommerce Product Photography & Studio Hero Generator',
    titleZh: 'AI 电商商品主图与高转化棚拍视觉生成方案',
    headlineEn: 'Studio-Grade Ecommerce Product Photography Without Booking a Shoot',
    headlineZh: '无需棚拍，用 AI 打造高点击率电商主图与商业静物大片',
    descriptionEn:
      'Generate Amazon, Shopify, and DTC product hero shots, pure-white packshots, and lifestyle scenes with locked product identity using Nano Banana 3, Seedream 5.5, and Kling Image 4.0.',
    descriptionZh:
      '上传商品实拍图并锁定主体，用 Nano Banana 3、Seedream 5.5 与 Kling Image 4.0 一键生成亚马逊/独立站/小红书商业主图、纯白底图与质感场景图。',
    recommendedModelIds: ['nano-banana-3', 'seedream/5-5', 'kling-4-0/image', 'flux-3/klein'],
    starterPromptEn:
      'Plan 3 high-converting e-commerce launch visuals for my product: a luxury studio hero shot (4:5), a clean pure-white packshot, and a lifestyle social cover.',
    starterPromptZh:
      '为我的商品策划 3 套高转化电商上新主图：棚拍质感主图（4:5）、纯净白底图、以及种草场景封面图。',
    stepsEn: [
      'Upload 1–3 clean photos of your real product and tag them as Subject Lock.',
      'Choose Direct Generate for instant studio output, or AI Creative Plan to get 3 distinct conversion angles + HEX brand palette.',
      'Export 2K/4K/8K finals and click 1-click next moves to generate white-background packshots or turn the hero into a 4K ad video.',
    ],
    stepsZh: [
      '上传 1–3 张商品实拍图并标记为「主体锁定」参考图。',
      '选择「直接生成」一步出图，或选「AI 创意方案」先获得 3 套差异化视觉构图与品牌配色简报。',
      '输出 2K/4K/8K 成品后，一键延展纯白底图、卖点信息图或直接转为商业广告视频。',
    ],
    faqs: [
      {
        qEn: 'Will AI keep my real product shape, texture, and logo accurate?',
        aEn: 'Yes. Pin your product photo with the Subject Lock tag and use Nano Banana 3, Seedream 5.5, or Flux Kontext Pro to preserve exact industrial geometry and surface finish.',
        qZh: 'AI 生图会改变我的真实商品外观和 Logo 吗？',
        aZh: '上传商品原图并设为「主体锁定」，配合 Nano Banana 3、Seedream 5.5 或 Flux Kontext Pro，可高度还原真实材质、轮廓与品牌细节。',
      },
      {
        qEn: 'Which model is best for pure-white Amazon or Shopify packshots?',
        aEn: 'Nano Banana 3 (2K/4K) delivers ultra-clean contact shadows and color accuracy, while Recraft Remove BG lets you extract transparent PNG cutouts in 1 click.',
        qZh: '做亚马逊或独立站白底图推荐哪个模型？',
        aZh: '推荐使用 Nano Banana 3（2K/4K）生成柔和真实底部阴影的棚拍白底图，也可以直接用 Recraft Remove BG 一键透明抠图。',
      },
    ],
  },
  storefront('amazon'),
  storefront('shopify'),
  {
    slug: 'ai-commercial-video-ads',
    verticals: ['ecommerce', '3d-product', 'creative-art'],
    mediaType: 'video',
    titleEn: 'AI Product Video Ad Generator for Ecommerce',
    titleZh: 'AI 商业产品广告短片生成（Veo 3.1 Lite / Kling 4.0 / HappyWan）',
    headlineEn: 'Create a Product Video Ad in Three Shots',
    headlineZh: '导演级 AI 商业广告视频：原生声效、首尾帧锁定与 4K 电影运镜',
    descriptionEn:
      'Plan a vertical ad from a product photo. Open with a detail, show the product in use, then end on the brand. Generate clips separately and stitch them in Studio.',
    descriptionZh:
      '仅需一张商品主图即可生成 5–15 秒带原生拟音与电影运镜的商业广告短片，支持 Veo 3.1 Lite、HappyWan、Kling 4.0 与 Gemini Omni 1.2 Flash。',
    recommendedModelIds: [
      'veo-3-1',
      'happywan/video',
      'kling-4.0/keyframe-to-video',
      'kling-3.0-omni',
    ],
    starterPromptEn:
      'Direct 3 commercial product video ads (Veo 3.1 Lite, Kling 4.0 Keyframe, HappyWan) with beat-by-beat camera motion, lighting sweeps, and native foley audio.',
    starterPromptZh:
      '为我的产品导演 3 套商业广告短片方案（Veo 3.1 Lite / Kling 4.0 关键帧 / HappyWan），包含镜头运动节奏、光影过渡与原生拟音设计。',
    stepsEn: [
      'Upload your hero product photo and assign it as First Frame (and optionally a second photo as Last Frame).',
      'Let AI Creative Director convert your brief into timed camera choreography + foley sound scripts, or run Direct Video Generate.',
      'For a speaker ad, show the brass rim, a hand turning the dial and the full speaker. Check all three clips before stitching and downloading the result.',
    ],
    stepsZh: [
      '上传商品主图并设为「视频首帧」（可选配第二张图作为「视频尾帧」）。',
      '用 AI 创意总监自动编写带时间轴运镜与声效的脚本，或切换「直接生成」一步出片。',
      '支持后台异步渲染与 Kie 回调限时保存到「我的作品」，关掉页面也不丢片。',
    ],
    faqs: [
      {
        qEn: 'Which AI video model supports native synchronized audio?',
        aEn: 'Veo 3.1 Lite, HappyWan, Kling O3 Omni, Grok Video 1.5, and LTX 2.5 Fast all support native audio and foley effects directly inside the generated video.',
        qZh: '哪些视频模型支持原生同步声效？',
        aZh: 'Veo 3.1 Lite、HappyWan、Kling O3 Omni、Grok Video 1.5 和 LTX 2.5 Fast 均原生支持环境拟音与同步音频。',
      },
      {
        qEn: 'Can I turn an existing generated product image into a video?',
        aEn: 'Yes! Click "Turn into Ad Video" right below any rendered image in Studio or My Assets to lock it as First Frame and rewrite the shot into a timed video script.',
        qZh: '可以把刚生成的商品主图直接变成视频吗？',
        aZh: '可以！在画板成品图或「我的作品」下方点击「生成广告视频」，系统会自动锁定原图为首帧并改写为视频脚本。',
      },
    ],
  },
  {
    slug: 'bento-spec-infographics',
    verticals: ['social-media', 'ecommerce'],
    mediaType: 'image',
    titleEn: 'AI Bento Grid & Product Feature Infographic Generator',
    titleZh: 'AI 苹果液态玻璃 Bento 卖点信息图与参数图生成器',
    headlineEn: 'Apple-Keynote Bento Feature Grids & Conversion Infographics in Seconds',
    headlineZh: '秒出苹果发布会级 Bento 卖点网格图与高转化详情页参数卡',
    descriptionEn:
      'Create crisp 16:9 and 3:4 Bento spec infographics with legible typography, translucent glass modules, and accurate product callouts powered by Nano Banana 3 and GPT Image 2.6.',
    descriptionZh:
      '使用 Nano Banana 3、GPT Image 2.6 Flare 与 Seedream 5.5，快速排版清晰可读的 16:9 / 3:4 液态玻璃 Bento 核心卖点图与电商 A+ 详情图。',
    recommendedModelIds: ['nano-banana-3', 'gpt-image-2-6/flare', 'seedream/5-5', 'qwen3/pro'],
    starterPromptEn:
      'Create a 16:9 Apple Liquid Glass Bento grid spec infographic highlighting 4 core specs of my product with crisp Swiss typography and balanced color tokens.',
    starterPromptZh:
      '为我的产品制作一张 16:9 苹果液态玻璃 Bento 卖点信息图，突出 4 个核心卖点参数，版式清晰留白高级。',
    stepsEn: [
      'Pick a proven Bento layout from Explore or describe your 3–5 hero product specs.',
      'Select Nano Banana 3 (2K/4K) or GPT Image 2.6 Flare for razor-sharp numeric & headline typography.',
      'Compare V1/V2/V3 versions side-by-side and download print-ready PNGs.',
    ],
    stepsZh: [
      '在灵感广场挑选 Bento 模板做同款，或直接输入产品的 3–5 个核心参数卖点。',
      '选用 Nano Banana 3（2K/4K）或 GPT Image 2.6 Flare 保证清晰无畸变的字体排版。',
      '支持 V1/V2/V3 左右拖动对比选定最佳版本并下载原图。',
    ],
    faqs: [
      {
        qEn: 'Which resolution should I use for Bento infographics with small text?',
        aEn: 'Always render at 2K or 4K on Nano Banana 3 or GPT Image 2.6 Flare so micro-labels and tabular specs stay crisp without garbled letters.',
        qZh: '含小字参数的 Bento 卖点图建议选什么画质？',
        aZh: '强烈建议在 Nano Banana 3 或 GPT Image 2.6 Flare 上选择 2K 或 4K 画质，确保数字与中文/英文标注锐利清晰不糊字。',
      },
    ],
  },
  {
    slug: 'brand-posters-typography',
    verticals: ['brand-poster', 'social-media'],
    mediaType: 'image',
    titleEn: 'AI Brand Poster, Swiss Grid & Chinese/English Typography Studio',
    titleZh: 'AI 品牌海报、瑞士网格与中英文精准字体设计工作台',
    headlineEn: 'Agency-Grade Brand Posters & Multilingual Campaign Typography',
    headlineZh: '广告公司级品牌海报、中文/英文大字排版与视觉主 KV',
    descriptionEn:
      'Design Swiss grid posters, launch key visuals, and Chinese/English promotional banners with accurate typography using Seedream 5.5, GPT Image 2.6, Qwen Image 3.0 Pro, and Ideogram V3.',
    descriptionZh:
      '集结 Seedream 5.5、GPT Image 2.6 Flare、Qwen Image 3.0 Pro 与 Ideogram V3，稳定生成中文/英文无乱码的品牌主 KV、活动海报与 Logo 图形。',
    recommendedModelIds: [
      'seedream/5-5',
      'gpt-image-2-6/flare',
      'qwen3/pro',
      'ideogram/v3-text-to-image',
    ],
    starterPromptEn:
      'Design 3 campaign brand posters using disciplined 60-30-10 color hierarchy and bold Swiss typography for my brand launch.',
    starterPromptZh:
      '为我的品牌上新设计 3 套不同风格的品牌主 KV 海报，包含精准中英文标题排版与 60-30-10 配色体系。',
    stepsEn: [
      'Specify your headline copy, brand HEX colors, and target channel (poster, banner, packaging).',
      'Use Seedream 5.5 / Qwen 3.0 Pro for Chinese copy, or GPT Image 2.6 / Ideogram V3 for English logos & Swiss posters.',
      'Refine typography placement conversationally in the left AI Creative Director chat pane.',
    ],
    stepsZh: [
      '输入海报主副标题文案、品牌 HEX 配色和投放渠道（线下海报 / 电商 Banner / 包装）。',
      '中文海报优先选 Seedream 5.5 或 Qwen Image 3.0 Pro；英文与图形 Logo 优先选 GPT Image 2.6 或 Ideogram V3。',
      '在左侧对话区随时让 AI 微调字号层级与留白构图。',
    ],
    faqs: [
      {
        qEn: 'Which models render Chinese poster text most accurately?',
        aEn: 'Seedream 5.5 and Qwen Image 3.0 Pro are specifically optimized for clean, accurate Chinese & bilingual poster typography.',
        qZh: '哪个模型写中文海报文字最准？',
        aZh: 'Seedream 5.5 与 Qwen Image 3.0 Pro 对中文大字与双语商业排版优化极佳，出字准确率最高。',
      },
    ],
  },
  {
    slug: 'social-media-reels-covers',
    verticals: ['social-media', 'portrait-photo'],
    mediaType: 'mixed',
    titleEn: 'TikTok, Reels & Xiaohongshu Viral Cover & Short Video Generator',
    titleZh: '小红书、TikTok、Reels 爆款种草封面与短视频一键制作',
    headlineEn: 'Research Live Social Trends & Ship Scroll-Stopping Covers + 9:16 Reels',
    headlineZh: '实时调研全网爆款钩子，一站产出小红书 3:4 封面与 9:16 竖屏短片',
    descriptionEn:
      'Built-in Serper web research analyzes live TikTok and Xiaohongshu visual trends, then generates matched 3:4 covers and 9:16 short videos with Seedream 5.5, Wan 3.0, and Gemini Omni 1.2.',
    descriptionZh:
      '内置全网实时趋势检索，先帮你拆解小红书/TikTok 爆款视觉套路，再用 Seedream 5.5、Wan 3.0 与 Gemini Omni 1.2 批量出 3:4 封面与 9:16 短视频。',
    recommendedModelIds: [
      'seedream/5-5',
      'nano-banana-3',
      'wan/3-0-video',
      'google/gemini-omni-flash-1-2',
    ],
    starterPromptEn:
      'Research live 2026 TikTok & Xiaohongshu visual hooks for my niche, pull inspiration references, and compose 2 scroll-stopping 3:4 covers + 1 vertical 9:16 short video.',
    starterPromptZh:
      '先联网调研我所在品类的最新小红书与 TikTok 爆款视觉趋势，再给我策划 2 张 3:4 种草封面 + 1 条 9:16 竖屏短视频。',
    stepsEn: [
      'Tell the AI Creative Director your product and target platform (TikTok, Instagram Reels, or Xiaohongshu).',
      'The Agent automatically runs live web & image search to ground your board in real converting visual trends.',
      'Render both 3:4 covers and 9:16 vertical motion clips inside the same project space.',
    ],
    stepsZh: [
      '告诉 AI 创意总监你的品类与目标平台（小红书 / TikTok / Instagram）。',
      'Agent 自动调用全网搜索抓趋势与真实灵感图，拒绝闭门造车。',
      '同一项目画板内同时出 3:4 封面图与 9:16 竖屏引流视频。',
    ],
    faqs: [
      {
        qEn: 'Does AIImageVideo automatically research current social media trends?',
        aEn: 'Yes. Mention any platform or trend and the Studio Agent runs live web search and image search behind the scenes before laying out your concepts.',
        qZh: '真的能自动调研最新的社媒爆款趋势吗？',
        aZh: '是的，只要在需求里提到小红书、TikTok 或竞品趋势，Agent 会自动调用实时搜索与搜图工具再出方案。',
      },
    ],
  },
  {
    slug: 'editorial-founder-portraits',
    verticals: ['portrait-photo'],
    mediaType: 'mixed',
    titleEn: 'Photorealistic Founder & Lifestyle Editorial Portrait AI Studio',
    titleZh: '去 AI 塑料感：胶片级创始人形象照与生活方式人像大片',
    headlineEn: 'Zero-Plastic Kodak Film Portraits & Natural Lookbook Motion',
    headlineZh: '告别假脸油腻感，生成真实皮肤纹理的胶片人像与动态 Lookbook',
    descriptionEn:
      'Create authentic 35mm Kodak Portra editorial portraits with natural skin texture and candid lighting using Flux 3 Klein, Nano Banana 3, and Kling O3.',
    descriptionZh:
      '使用 Flux 3 Klein、Nano Banana 3 与 Kling O3，生成具备真实光影、自然肤质与胶片颗粒的创始人官网照、品牌模特图与动态短片。',
    recommendedModelIds: ['flux-3/klein', 'nano-banana-3', 'kling-4-0/image', 'kling-3.0-omni'],
    starterPromptEn:
      'Plan a zero-plastic 35mm Kodak Portra 400 editorial founder portrait series with natural window light and candid studio framing.',
    starterPromptZh:
      '策划一组完全去 AI 塑料感、像 Kodak Portra 400 胶片实拍的创始人官网形象照与自然光影人像。',
    stepsEn: [
      'Optionally upload a portrait photo tagged as Character Ref to preserve facial likeness.',
      'Render with Flux 3 Klein or Nano Banana 3 for authentic film grain and zero-plastic skin detail.',
      'Extend your favorite portrait into a subtle 5s lookbook motion clip with Kling O3 or Veo 3.1 Lite.',
    ],
    stepsZh: [
      '可选上传一张人物照片并标记为「人物参考」保持面部特征一致。',
      '使用 Flux 3 Klein 或 Nano Banana 3 生成自然光影与真实皮肤质感大片。',
      '一键延展为 5 秒微动态官网 Lookbook 视频。',
    ],
    faqs: [
      {
        qEn: 'How do I avoid the waxy AI plastic skin look?',
        aEn: 'Our Studio prompts automatically pair natural 35mm lens specs, off-axis soft key lighting, and micro-texture cues on Flux 3 Klein and Nano Banana 3.',
        qZh: '怎么避免人物生成出来有严重的 AI 塑料磨皮感？',
        aZh: '画板内置真实 35mm 镜头、自然偏轴柔光与肤质细节提示词配方，搭配 Flux 3 Klein 与 Nano Banana 3 效果最接近实拍。',
      },
    ],
  },
  {
    slug: 'product-cutout-upscale',
    verticals: ['transparent-asset', 'ecommerce'],
    mediaType: 'image',
    titleEn: 'AI Transparent PNG Cutout & 4K Print Image Upscaler',
    titleZh: '电商一键发丝级透明抠图与印刷级 4K 超清无损放大工具',
    headlineEn: '1-Click Transparent PNG Cutouts & 2x/4x Print-Ready Upscaling',
    headlineZh: '免写提示词：一键透明底抠图（Recraft）与 4K 超清放大（Topaz）',
    descriptionEn:
      'Remove backgrounds into clean transparent PNGs with Recraft Remove BG (2 credits) or enhance photos up to 4K print quality with Topaz 4K Upscale directly inside Studio.',
    descriptionZh:
      '上传商品图即可 1 键运行 Recraft 透明抠图（2 积分）或 Topaz 4K 无损放大（11 积分起），无需编写复杂提示词，出图自动归档作品库。',
    recommendedModelIds: ['recraft/remove-background', 'topaz/image-upscale', 'nano-banana-3'],
    starterPromptEn: 'Remove background cleanly with transparent PNG alpha',
    starterPromptZh: '一键透明底发丝级抠图',
    stepsEn: [
      'Switch to Direct Generate and select Recraft Remove BG (2cr) or Topaz 4K Upscale (11cr).',
      'Upload or paste (Ctrl+V) your product photo — no prompt required.',
      'Download your transparent PNG or 4K print asset directly from the card or My Assets.',
    ],
    stepsZh: [
      '切换「直接生成」模式并选择 Recraft Remove BG（2 积分）或 Topaz 4K Upscale（11 积分）。',
      '拖入或 Ctrl+V 粘贴商品原图——无需填写任何提示词。',
      '几秒后直接下载高清透明 PNG 或印刷级 4K 大图。',
    ],
    faqs: [
      {
        qEn: 'Do I need to write a prompt for background removal or upscaling?',
        aEn: 'No! Upload your image and click Generate directly — Studio automatically handles the utility request.',
        qZh: '使用抠图和超清放大需要写英文提示词吗？',
        aZh: '完全不需要！上传原图后直接点击生成按钮即可一键出图。',
      },
    ],
  },
  {
    slug: '3d-hardware-product-renders',
    verticals: ['3d-product', 'transparent-asset'],
    mediaType: 'mixed',
    titleEn: '3D Exploded Hardware & Industrial Product Render Studio',
    titleZh: '3D 硬件拆解爆炸图与工业设计质感动画生成',
    headlineEn: 'Floating Industrial Exploded Views & 3D Assembly Animations',
    headlineZh: '苹果级 3D 硬件悬浮拆解图与机械结构组装短视频',
    descriptionEn:
      'Render razor-sharp floating component diagrams, anodized metal & glass materials, and 3D hardware assembly animations with Nano Banana 3, Kling Image 4.0, and MiniMax H3.',
    descriptionZh:
      '用 Nano Banana 3、Kling Image 4.0 与 MiniMax H3 渲染高精度阳极氧化金属、光学镜片拆解爆炸图与 3D 工业组装动画。',
    recommendedModelIds: [
      'nano-banana-3',
      'kling-4-0/image',
      'minimax-h3/text-to-video',
      'kling-4.0/reference-to-video',
    ],
    starterPromptEn:
      'Create a floating 3-layer exploded industrial hardware render showing brushed aluminum, optical lens, and internal acoustic core, plus a 3D assembly video concept.',
    starterPromptZh:
      '策划一套三层悬浮 3D 硬件拆解爆炸图（拉丝金属 + 光学镜片 + 内部声学核心），并配套一条 3D 组装动画视频方案。',
    stepsEn: [
      'Describe your hardware materials (anodized aluminum, frosted glass, ceramic) and key internal components.',
      'Generate crisp 4K/8K exploded stills on Nano Banana 3 or Kling Image 4.0.',
      'Animate the assembly sequence in 1 click using MiniMax H3 or Kling 4.0.',
    ],
    stepsZh: [
      '描述产品材质（阳极氧化铝、磨砂玻璃、陶瓷等）与想展示的核心内部结构。',
      '先用 Nano Banana 3 或 Kling Image 4.0 生成 4K/8K 清晰结构拆解图。',
      '锁定拆解图为首帧，用 MiniMax H3 或 Kling 4.0 一键生成 3D 组装动画。',
    ],
    faqs: [
      {
        qEn: 'Which video model works best for 3D hardware assembly motion?',
        aEn: 'MiniMax H3 (Hailuo 03) and Kling 4.0 excel at rigid-body hardware geometry, metallic reflections, and smooth mechanical camera sweeps.',
        qZh: '3D 硬件拆解组装动画推荐用哪个视频模型？',
        aZh: 'MiniMax H3（海螺 03）和 Kling 4.0 对刚体结构、金属高光反射与平滑机械运镜表现最为稳定。',
      },
    ],
  },
];

export function getUseCaseBySlug(slug: string): UseCaseSeoDef | null {
  return USE_CASE_CATALOG.find((u) => u.slug === slug) || null;
}

export function resolveUseCaseModels(uc: UseCaseSeoDef): ModelDefinition[] {
  return uc.recommendedModelIds.map((id) => getModelDefinition(id));
}
