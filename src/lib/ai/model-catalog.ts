export type MediaType = 'image' | 'video';

export type KieProtocol = 'jobs' | 'flux-kontext';

export type ModelDefinition = {
  id: string;
  name: string;
  vendor: string;
  mediaType: MediaType;
  protocol: KieProtocol;
  apiModelT2M?: string;
  apiModelI2M?: string;
  supportsTextToMedia: boolean;
  supportsImageToMedia: boolean;
  defaultCredits: number;
  creditsByResolution?: Record<string, number>;
  defaultAspectRatio: string;
  aspectRatios: string[];
  defaultResolution: string;
  resolutions: string[];
  defaultDurationSec?: number;
  durations?: number[];
  maxDurationByResolution?: Record<string, number>;
  flatDurationPricing?: boolean;
  badge?: string;
  tags?: string[];
  tagsZh?: string[];
  bestFor: string;
  bestForZh: string;
  featured?: boolean;
};

/**
 * Curated 26-model live Kie.ai catalog (verified against Kie.ai Market & API Reference 2026-12-12).
 * Removed discontinued/delisted models (veo3_fast, veo3, Sora 2, Runway, Midjourney, Seedance 2.5, legacy editions).
 */
export const MODEL_CATALOG: ModelDefinition[] = [
  // ======================== IMAGE MODELS (14) ========================
  {
    id: 'nano-banana-3',
    name: 'Nano Banana 3',
    vendor: 'Google',
    mediaType: 'image',
    protocol: 'jobs',
    apiModelT2M: 'nano-banana-3',
    apiModelI2M: 'nano-banana-3',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 7,
    creditsByResolution: { '1K': 5, '2K': 7, '4K': 10, '8K': 20 },
    defaultAspectRatio: '4:5',
    aspectRatios: ['1:1', '4:5', '3:4', '4:3', '16:9', '9:16', '3:2', '2:3', '21:9'],
    defaultResolution: '2K',
    resolutions: ['1K', '2K', '4K', '8K'],
    badge: 'New 8K Flagship',
    tags: ['8K Crisp', 'Typography', 'Multi-Ref'],
    tagsZh: ['8K 高画质', '文字排版', '多图参考'],
    bestFor: 'Newest Google 8K flagship: typography, Bento infographics, transparent PNG & up to 6 refs',
    bestForZh: '最新 Google 8K 旗舰：商业主图、精准排版、Bento 信息图与最多 6 张参考图',
    featured: true,
  },
  {
    id: 'nano-banana-2-1',
    name: 'Nano Banana 2.1',
    vendor: 'Google',
    mediaType: 'image',
    protocol: 'jobs',
    apiModelT2M: 'google/nano-banana-2-1',
    apiModelI2M: 'google/nano-banana-2-1',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 7,
    creditsByResolution: { '1K': 5, '2K': 7, '4K': 10 },
    defaultAspectRatio: '4:5',
    aspectRatios: ['1:1', '4:5', '3:4', '16:9', '9:16', '3:2', '2:3'],
    defaultResolution: '2K',
    resolutions: ['1K', '2K', '4K'],
    badge: 'Fast Studio',
    bestFor: 'Fast commercial graphics, consistent product edits & clean layouts',
    bestForZh: '高速商业主图、商品修图与稳定品牌视觉一致性',
    featured: true,
  },
  {
    id: 'nano-banana-pro',
    name: 'Nano Banana Pro',
    vendor: 'Google',
    mediaType: 'image',
    protocol: 'jobs',
    apiModelT2M: 'nano-banana-pro',
    apiModelI2M: 'nano-banana-pro',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 20,
    creditsByResolution: { '1K': 20, '2K': 20, '4K': 27 },
    defaultAspectRatio: '4:5',
    aspectRatios: ['1:1', '4:5', '3:4', '16:9', '9:16', '3:2', '2:3'],
    defaultResolution: '2K',
    resolutions: ['1K', '2K', '4K'],
    badge: 'Pro Studio',
    bestFor: 'Ultra-sharp 2K/4K luxury product photography & complex editorial compositions',
    bestForZh: '高质感 2K/4K 奢侈品棚拍与复杂商业版式',
  },
  {
    id: 'seedream/5-5',
    name: 'Seedream 5.5',
    vendor: 'ByteDance',
    mediaType: 'image',
    protocol: 'jobs',
    apiModelT2M: 'seedream/5-5-text-to-image',
    apiModelI2M: 'seedream/5-5-image-to-image',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 7,
    creditsByResolution: { '1K': 4, '1.5K': 4, '2K': 7, '3K': 16 },
    defaultAspectRatio: '3:4',
    aspectRatios: ['1:1', '3:4', '4:3', '16:9', '9:16', '2:3', '3:2', '21:9'],
    defaultResolution: '2K',
    resolutions: ['1K', '1.5K', '2K', '3K'],
    badge: 'New CN/EN 3K',
    tags: ['CN/EN Text', '3K Detail', 'E-Com'],
    tagsZh: ['中文文字', '3K 高画质', '电商主图'],
    bestFor: 'ByteDance 5.5 flagship: native Chinese/English posters, 3K detail & transparent PNGs',
    bestForZh: '字节 5.5 最新旗舰：中英文海报排版、3K 细节与小红书高转化审美',
    featured: true,
  },
  {
    id: 'gpt-image-2-6/flare',
    name: 'GPT Image 2.6 Flare',
    vendor: 'OpenAI',
    mediaType: 'image',
    protocol: 'jobs',
    apiModelT2M: 'gpt-image-2-6/flare-text-to-image',
    apiModelI2M: 'gpt-image-2-6/flare-image-to-image',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 11,
    creditsByResolution: { '1K': 7, '2K': 11, '4K': 20 },
    defaultAspectRatio: '4:5',
    aspectRatios: ['1:1', '4:5', '3:4', '4:3', '16:9', '9:16', '3:2', '2:3'],
    defaultResolution: '2K',
    resolutions: ['1K', '2K', '4K'],
    badge: 'New Text Master',
    tags: ['Typography', '4K Crisp', 'Multi-Ref'],
    tagsZh: ['文字排版', '4K 高画质', '多图融合'],
    bestFor: 'OpenAI 2.6 flagship: strict instruction adherence, ad typography & up to 6 ref images',
    bestForZh: 'OpenAI 2.6 新旗舰：极强指令遵循、精准广告字体与多图融合',
    featured: true,
  },
  {
    id: 'gpt-image-2-6/economy',
    name: 'GPT Image 2.6 Eco',
    vendor: 'OpenAI',
    mediaType: 'image',
    protocol: 'jobs',
    apiModelT2M: 'gpt-image-2-6/economy-text-to-image',
    apiModelI2M: 'gpt-image-2-6/economy-image-to-image',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 6,
    defaultAspectRatio: '1:1',
    aspectRatios: ['1:1', '4:3', '16:9', '9:16', '3:2', '2:3', '21:9'],
    defaultResolution: '1K',
    resolutions: ['1K'],
    badge: 'Eco',
    bestFor: 'Fast budget-friendly OpenAI 2.6 drafts & quick campaign explorations',
    bestForZh: '高性价比 GPT 2.6 快速草图与批量创意测试',
  },
  {
    id: 'kling-4-0/image',
    name: 'Kling Image 4.0',
    vendor: 'Kuaishou',
    mediaType: 'image',
    protocol: 'jobs',
    apiModelT2M: 'kling-4-0/image',
    apiModelI2M: 'kling-4-0/image',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 7,
    creditsByResolution: { '2k': 7, '4k': 14, '8k': 27 },
    defaultAspectRatio: '3:4',
    aspectRatios: ['1:1', '3:4', '4:3', '16:9', '9:16', '3:2', '2:3', '21:9'],
    defaultResolution: '2k',
    resolutions: ['2k', '4k', '8k'],
    badge: 'New 8K',
    bestFor: 'Native 2K/4K/8K commercial photography & multi-reference e-commerce sets',
    bestForZh: '可灵 4.0 最新生图：原生 2K/4K/8K 质感与多参考电商套图',
    featured: true,
  },
  {
    id: 'flux-3/klein',
    name: 'Flux 3 Klein',
    vendor: 'Black Forest Labs',
    mediaType: 'image',
    protocol: 'jobs',
    apiModelT2M: 'flux-3/klein-text-to-image',
    apiModelI2M: 'flux-3/klein-edit-image',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 3,
    creditsByResolution: { '1K': 2, '2K': 3, '4K': 8 },
    defaultAspectRatio: '3:4',
    aspectRatios: ['1:1', '4:3', '3:4', '3:2', '2:3', '16:9', '9:16'],
    defaultResolution: '2K',
    resolutions: ['1K', '2K', '4K'],
    badge: 'Fastest',
    tags: ['Value', 'Photo Realism', 'Fast'],
    tagsZh: ['高性价比', '真实摄影', '极速'],
    bestFor: 'Photorealistic textures at ultra-low credit cost & crisp lighting',
    bestForZh: '极低积分成本输出真实材质与摄影级光影',
    featured: true,
  },
  {
    id: 'flux-kontext-pro',
    name: 'Flux Kontext Pro',
    vendor: 'Black Forest Labs',
    mediaType: 'image',
    protocol: 'flux-kontext',
    apiModelT2M: 'flux-kontext-pro',
    apiModelI2M: 'flux-kontext-pro',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 6,
    defaultAspectRatio: '3:4',
    aspectRatios: ['1:1', '4:3', '3:4', '16:9', '9:16'],
    defaultResolution: '2K',
    resolutions: ['2K'],
    badge: 'Edit Pro',
    bestFor: 'Surgical reference-locked product restyling and background swaps',
    bestForZh: '精准锁定商品外观的局部修改与换背景',
  },
  {
    id: 'grok-imagine-image-2-0',
    name: 'Grok Image 2.0',
    vendor: 'xAI',
    mediaType: 'image',
    protocol: 'jobs',
    apiModelT2M: 'grok-imagine-image-2-0/text-to-image',
    apiModelI2M: 'grok-imagine-image-2-0/image-edit',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 5,
    defaultAspectRatio: '16:9',
    aspectRatios: ['1:1', '3:2', '2:3', '16:9', '9:16'],
    defaultResolution: '2K',
    resolutions: ['2K'],
    badge: 'New',
    bestFor: 'Punchy social covers, bold editorial aesthetics & fast image edits',
    bestForZh: 'xAI 2.0 新生图：强冲击力社媒封面与快速视觉改图',
  },
  {
    id: 'qwen3/pro',
    name: 'Qwen Image 3.0 Pro',
    vendor: 'Alibaba',
    mediaType: 'image',
    protocol: 'jobs',
    apiModelT2M: 'qwen3/pro-text-to-image',
    apiModelI2M: 'qwen3/pro-image-to-image',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 14,
    creditsByResolution: { '1K': 7, '2K': 14 },
    defaultAspectRatio: '3:4',
    aspectRatios: ['1:1', '3:4', '4:3', '16:9', '9:16', '3:2', '2:3', '21:9'],
    defaultResolution: '2K',
    resolutions: ['1K', '2K'],
    badge: 'New CN Poster',
    bestFor: 'Top-tier Chinese typography posters, packaging design & clean commercial scenes',
    bestForZh: '通义万相 Qwen 3.0 Pro：顶尖中文海报排版与包装视觉',
  },
  {
    id: 'ideogram/v3-text-to-image',
    name: 'Ideogram V3',
    vendor: 'Ideogram',
    mediaType: 'image',
    protocol: 'jobs',
    apiModelT2M: 'ideogram/v3-text-to-image',
    supportsTextToMedia: true,
    supportsImageToMedia: false,
    defaultCredits: 4,
    defaultAspectRatio: '3:4',
    aspectRatios: ['1:1', '3:4', '4:3', '16:9', '9:16'],
    defaultResolution: '2K',
    resolutions: ['2K'],
    badge: 'Logo & Type',
    bestFor: 'Precision vector logos, Swiss graphic posters & merchandise typography',
    bestForZh: '精准 Logo 徽标、矢量海报与包装字体设计',
  },
  {
    id: 'recraft/remove-background',
    name: 'Recraft Remove BG',
    vendor: 'Recraft',
    mediaType: 'image',
    protocol: 'jobs',
    apiModelI2M: 'recraft/remove-background',
    supportsTextToMedia: false,
    supportsImageToMedia: true,
    defaultCredits: 2,
    defaultAspectRatio: '1:1',
    aspectRatios: ['1:1'],
    defaultResolution: '2K',
    resolutions: ['2K'],
    badge: 'Utility',
    tags: ['Image Required', 'Cutout'],
    tagsZh: ['需上传图片', '一键抠图'],
    bestFor: '1-click transparent PNG alpha cutout for e-commerce product shots',
    bestForZh: '电商商品一键发丝级透明抠图（需先上传参考图）',
  },
  {
    id: 'topaz/image-upscale',
    name: 'Topaz 4K Upscale',
    vendor: 'Topaz',
    mediaType: 'image',
    protocol: 'jobs',
    apiModelI2M: 'topaz/image-upscale',
    supportsTextToMedia: false,
    supportsImageToMedia: true,
    defaultCredits: 11,
    creditsByResolution: { '2K': 11, '4K': 22 },
    defaultAspectRatio: '1:1',
    aspectRatios: ['1:1'],
    defaultResolution: '2K',
    resolutions: ['2K', '4K'],
    badge: 'Utility',
    tags: ['Image Required', '4K Upscale'],
    tagsZh: ['需上传图片', '高清放大'],
    bestFor: 'Print-ready 2x/4x detail enhancement on generated or uploaded photos',
    bestForZh: '印刷级 2x/4x 无损超清放大（需先上传原图）',
  },

  // ======================== VIDEO MODELS (12) ========================
  {
    id: 'veo-3-1',
    name: 'Veo 3.1 Lite',
    vendor: 'Google',
    mediaType: 'video',
    protocol: 'jobs',
    apiModelT2M: 'veo-3-1',
    apiModelI2M: 'veo-3-1',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 17,
    creditsByResolution: { '720p': 17, '1080p': 25, '4k': 85 },
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16'],
    defaultResolution: '720p',
    resolutions: ['720p', '1080p', '4k'],
    defaultDurationSec: 8,
    durations: [4, 6, 8],
    flatDurationPricing: true,
    badge: '4K + Audio',
    tags: ['Native Audio', 'First/Last Frame', '4K'],
    tagsZh: ['原生音频', '首尾帧', '4K 高画质'],
    bestFor: 'Google Veo 3.1 Lite: synchronized native audio, first/last frame control & up to 4K (flat per-video pricing)',
    bestForZh: 'Google Veo 3.1 Lite：原生同步声效、首尾帧锁定，最高支持 4K（按条计费）',
    featured: true,
  },
  {
    id: 'happywan/video',
    name: 'HappyWan',
    vendor: 'Alibaba',
    mediaType: 'video',
    protocol: 'jobs',
    apiModelT2M: 'happywan/video',
    apiModelI2M: 'happywan/video',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 110,
    creditsByResolution: { '480P': 55, '720P': 110, '1080P': 220 },
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    defaultResolution: '720P',
    resolutions: ['480P', '720P', '1080P'],
    defaultDurationSec: 5,
    durations: [5, 10, 15],
    badge: 'New Flagship Audio',
    tags: ['Native Audio', 'First/Last Frame', 'Long Shot'],
    tagsZh: ['原生音频', '首尾帧', '长镜头'],
    bestFor: 'Brand-new Alibaba flagship: 5–15s native audio, multi-reference & cinematic storytelling',
    bestForZh: '阿里 12 月最新旗舰：原生音频、多参考一致性与 5–15 秒叙事大片',
    featured: true,
  },
  {
    id: 'kling-4.0/reference-to-video',
    name: 'Kling 4.0 Reference',
    vendor: 'Kuaishou',
    mediaType: 'video',
    protocol: 'jobs',
    apiModelT2M: 'kling-4.0/reference-to-video',
    apiModelI2M: 'kling-4.0/reference-to-video',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 158,
    creditsByResolution: { '720p': 158, '1080p': 235, '4k': 545 },
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    defaultResolution: '720p',
    resolutions: ['720p', '1080p', '4k'],
    defaultDurationSec: 5,
    durations: [5, 10],
    badge: 'Kling 4.0 4K',
    bestFor: 'Next-gen physics, fluid splashes, multi-image reference lock & up to 4K HDR',
    bestForZh: '可灵 4.0 旗舰：流体物理、多图主体锁定，最高 4K 商业质感',
    featured: true,
  },
  {
    id: 'kling-4.0/keyframe-to-video',
    name: 'Kling 4.0 Keyframe',
    vendor: 'Kuaishou',
    mediaType: 'video',
    protocol: 'jobs',
    apiModelT2M: 'kling-4.0/keyframe-to-video',
    apiModelI2M: 'kling-4.0/keyframe-to-video',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 158,
    creditsByResolution: { '720p': 158, '1080p': 235, '4k': 545 },
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    defaultResolution: '720p',
    resolutions: ['720p', '1080p', '4k'],
    defaultDurationSec: 5,
    durations: [5, 10],
    badge: 'First/Last Frame',
    tags: ['First/Last Frame', '4K', 'Physics'],
    tagsZh: ['首尾帧', '4K 高画质', '电影物理'],
    bestFor: 'Precision first-frame & last-frame commercial product reveals and smooth transitions',
    bestForZh: '可灵 4.0 关键帧：精准首尾帧衔接、商品揭幕与丝滑转场',
    featured: true,
  },
  {
    id: 'kling-3.0-omni',
    name: 'Kling O3 Omni',
    vendor: 'Kuaishou',
    mediaType: 'video',
    protocol: 'jobs',
    apiModelT2M: 'kling-3.0-omni/text-to-video',
    apiModelI2M: 'kling-3.0-omni/image-to-video',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 112,
    creditsByResolution: { '720p': 112, '1080p': 140, '4k': 416 },
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16', '1:1'],
    defaultResolution: '720p',
    resolutions: ['720p', '1080p', '4k'],
    defaultDurationSec: 5,
    durations: [5, 10, 15],
    badge: 'Multi-Shot',
    bestFor: 'Kling O3 all-in-one commercial video with audio & multi-shot camera choreography',
    bestForZh: '可灵 O3 全能版：支持原生声效、多镜头叙事与高转化商业短片',
    featured: true,
  },
  {
    id: 'google/gemini-omni-flash-1-2',
    name: 'Gemini Omni 1.2 Flash',
    vendor: 'Google',
    mediaType: 'video',
    protocol: 'jobs',
    apiModelT2M: 'google/gemini-omni-flash-1-2',
    apiModelI2M: 'google/gemini-omni-flash-1-2',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 22,
    creditsByResolution: { '720p': 22, '1080p': 44, '4k': 88 },
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16'],
    defaultResolution: '720p',
    resolutions: ['720p', '1080p', '4k'],
    defaultDurationSec: 5,
    durations: [5, 8, 10],
    badge: 'New Ultra-Fast',
    bestFor: 'Google ultra-fast low-cost video generation with first/last frame & multi-ref support',
    bestForZh: 'Google 超快低价视频新模型，支持首尾帧与多图参考',
    featured: true,
  },
  {
    id: 'wan/3-0-video',
    name: 'Wan 3.0 Video',
    vendor: 'Alibaba',
    mediaType: 'video',
    protocol: 'jobs',
    apiModelT2M: 'wan/3-0-video',
    apiModelI2M: 'wan/3-0-video',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 88,
    creditsByResolution: { '480p': 44, '720p': 88, '1080p': 176 },
    defaultAspectRatio: '9:16',
    aspectRatios: ['16:9', '9:16', '1:1'],
    defaultResolution: '720p',
    resolutions: ['480p', '720p', '1080p'],
    defaultDurationSec: 5,
    durations: [5, 10],
    badge: 'E-Com Value',
    bestFor: 'High-volume TikTok Shop & Xiaohongshu product demos with crisp textures',
    bestForZh: '电商带货短视频、小红书种草体验与高性价比 1080p 渲染',
  },
  {
    id: 'minimax-h3/text-to-video',
    name: 'MiniMax H3 (Hailuo 03)',
    vendor: 'MiniMax',
    mediaType: 'video',
    protocol: 'jobs',
    apiModelT2M: 'minimax-h3/text-to-video',
    apiModelI2M: 'minimax-h3/image-to-video',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 54,
    creditsByResolution: { '768p': 54, '1080p': 86 },
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16', '1:1'],
    defaultResolution: '768p',
    resolutions: ['768p', '1080p'],
    defaultDurationSec: 6,
    durations: [6, 10],
    badge: '3D & Hardware',
    bestFor: 'Exploded 3D hardware animations, dramatic camera sweeps & clean physics',
    bestForZh: '海螺 H3：3D 工业爆炸组装动画、精准镜头运动与原生声效',
  },
  {
    id: 'grok-imagine-video-1-5-preview',
    name: 'Grok Video 1.5',
    vendor: 'xAI',
    mediaType: 'video',
    protocol: 'jobs',
    apiModelI2M: 'grok-imagine-video-1-5-preview',
    supportsTextToMedia: false,
    supportsImageToMedia: true,
    defaultCredits: 40,
    creditsByResolution: { '480p': 22, '720p': 40, '1080p': 72 },
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    defaultResolution: '720p',
    resolutions: ['480p', '720p', '1080p'],
    defaultDurationSec: 8,
    durations: [6, 8, 10],
    badge: 'New I2V + Audio',
    tags: ['Image Required', 'Native Audio', 'I2V'],
    tagsZh: ['需上传图片', '原生音频', '图生视频'],
    bestFor: 'High-energy image-to-video with native audio (upload a reference image first)',
    bestForZh: 'xAI 1.5 图生视频（含原生声效，需先上传或锁定一张参考图）',
  },
  {
    id: 'ltx/2-5-fast',
    name: 'LTX 2.5 Fast',
    vendor: 'Lightricks',
    mediaType: 'video',
    protocol: 'jobs',
    apiModelT2M: 'ltx/2-5-fast-text-to-video',
    apiModelI2M: 'ltx/2-5-fast-image-to-video',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 72,
    creditsByResolution: { '720p': 72, '1080p': 96, '1440p': 145 },
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16', '1:1', '3:2', '2:3'],
    defaultResolution: '720p',
    resolutions: ['720p', '1080p', '1440p'],
    defaultDurationSec: 6,
    durations: [6, 10, 16],
    maxDurationByResolution: { '1440p': 10 },
    badge: 'New 16s Audio',
    tags: ['Native Audio', '1440p', 'Long Shot'],
    tagsZh: ['原生音频', '1440p 高清', '长镜头'],
    bestFor: 'Long-form 6–16s cinematic audio-video clips (up to 10s at 1440p)',
    bestForZh: 'Lightricks LTX 2.5：支持 6–16 秒连贯有声镜头（1440p 最高 10 秒）',
  },
  {
    id: 'bytedance/seedance-v1-pro-fast',
    name: 'Seedance 1.0 Pro Fast',
    vendor: 'ByteDance',
    mediaType: 'video',
    protocol: 'jobs',
    apiModelT2M: 'bytedance/seedance-v1-pro-fast',
    apiModelI2M: 'bytedance/seedance-v1-pro-fast',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 9,
    creditsByResolution: { '720p': 9, '1080p': 18 },
    defaultAspectRatio: '9:16',
    aspectRatios: ['16:9', '9:16', '1:1'],
    defaultResolution: '720p',
    resolutions: ['720p', '1080p'],
    defaultDurationSec: 5,
    durations: [5, 10],
    badge: 'ByteDance Eco',
    bestFor: 'Fast budget-friendly lifestyle reels & rapid motion ideation',
    bestForZh: '字节高性价比快速短视频与种草动效测试',
  },
  {
    id: 'pixverse-v6-max/text-to-video',
    name: 'PixVerse V6 Max',
    vendor: 'PixVerse',
    mediaType: 'video',
    protocol: 'jobs',
    apiModelT2M: 'pixverse-v6-max/text-to-video',
    apiModelI2M: 'pixverse-v6-max/image-to-video',
    supportsTextToMedia: true,
    supportsImageToMedia: true,
    defaultCredits: 27,
    creditsByResolution: { '720p': 27, '1080p': 54 },
    defaultAspectRatio: '9:16',
    aspectRatios: ['16:9', '9:16', '1:1'],
    defaultResolution: '720p',
    resolutions: ['720p', '1080p'],
    defaultDurationSec: 5,
    durations: [5, 8],
    bestFor: 'Stylized creative transitions, anime/3D reels & viral visual effects',
    bestForZh: '风格化创意转场、3D 动画与社媒特效短视频',
  },
];

const MODEL_MAP = new Map<string, ModelDefinition>(
  MODEL_CATALOG.map((m) => [m.id, m])
);

// Lightweight fallback aliases so existing playbooks or saved sessions never crash
const MODEL_ALIASES: Record<string, string> = {
  'nano-banana': 'nano-banana-3',
  'nano-banana-2': 'nano-banana-3',
  'nano-banana-2-lite': 'nano-banana-2-1',
  'gpt-image-2': 'gpt-image-2-6/flare',
  'gpt-image-2-5-flare': 'gpt-image-2-6/flare',
  'gpt-image/1.5': 'gpt-image-2-6/economy',
  'gpt4o-image': 'gpt-image-2-6/flare',
  'seedream/5-pro': 'seedream/5-5',
  'seedream/5-flash': 'seedream/5-5',
  'seedream/4.5': 'seedream/5-5',
  'doubao-seedream-5-0-260128': 'seedream/5-5',
  'doubao-seedream-4-0-250828': 'seedream/5-5',
  'grok-4.2-image': 'grok-imagine-image-2-0',
  'qwen2/text-to-image': 'qwen3/pro',
  'flux-2/pro': 'flux-3/klein',
  'flux-kontext-max': 'flux-kontext-pro',
  'veo_3_1-fast-4K': 'veo-3-1',
  'veo_3_1-4K': 'veo-3-1',
  'veo3-fast': 'veo-3-1',
  'veo3-lite': 'veo-3-1',
  'veo3': 'veo-3-1',
  'kling-3.0/video-pro': 'kling-3.0-omni',
  'kling-3.0/video': 'kling-3.0-omni',
  'kling/v3-turbo': 'kling-3.0-omni',
  'kling-2.6/text-to-video': 'kling-3.0-omni',
  'bytedance/seedance-2-5': 'bytedance/seedance-v1-pro-fast',
  'bytedance/seedance-2-fast': 'bytedance/seedance-v1-pro-fast',
  'bytedance/seedance-2': 'bytedance/seedance-v1-pro-fast',
  'wan/3-0-video-prime': 'happywan/video',
  'wan/2-7': 'wan/3-0-video',
  'sora-2-text-to-video': 'veo-3-1',
  'sora-2-image-to-video': 'veo-3-1',
  'runway/text-to-video': 'kling-4.0/reference-to-video',
  'runway/image-to-video': 'kling-4.0/keyframe-to-video',
  'hailuo/2-3-image-to-video-pro': 'minimax-h3/text-to-video',
  'grok-imagine/text-to-video': 'grok-imagine-video-1-5-preview',
  'grok-imagine/image-to-video': 'grok-imagine-video-1-5-preview',
};

export const MODEL_COUNTS = {
  total: MODEL_CATALOG.length,
  image: MODEL_CATALOG.filter((m) => m.mediaType === 'image').length,
  video: MODEL_CATALOG.filter((m) => m.mediaType === 'video').length,
};

export function getModelDefinition(modelId?: string | null): ModelDefinition {
  if (!modelId) return MODEL_MAP.get('nano-banana-3')!;
  const direct = MODEL_MAP.get(modelId);
  if (direct) return direct;
  const alias = MODEL_ALIASES[modelId];
  if (alias && MODEL_MAP.has(alias)) return MODEL_MAP.get(alias)!;
  return MODEL_MAP.get('nano-banana-3')!;
}

export function isLegacyModelAlias(modelId?: string | null): boolean {
  if (!modelId) return false;
  return !MODEL_MAP.has(modelId) && Boolean(MODEL_ALIASES[modelId]);
}

export function getAllowedDurationsForModel(
  def: ModelDefinition,
  resolution?: string
): number[] {
  if (def.mediaType !== 'video') return [];
  const all = def.durations || (def.defaultDurationSec ? [def.defaultDurationSec] : []);
  if (!def.maxDurationByResolution || !resolution) return all;
  const maxDur =
    def.maxDurationByResolution[resolution] ??
    def.maxDurationByResolution[resolution.toLowerCase()] ??
    def.maxDurationByResolution[resolution.toUpperCase()];
  if (!maxDur) return all;
  const filtered = all.filter((d) => d <= maxDur);
  return filtered.length > 0 ? filtered : all.slice(0, 1);
}

export function getResolutionBaseCredits(
  def: ModelDefinition,
  resolution?: string
): number {
  const resKey = resolution || def.defaultResolution;
  return (
    def.creditsByResolution?.[resKey] ??
    def.creditsByResolution?.[resKey.toUpperCase()] ??
    def.creditsByResolution?.[resKey.toLowerCase()] ??
    def.defaultCredits
  );
}

export function normalizeMediaParams(
  modelId: string,
  opts?: {
    aspectRatio?: string;
    resolution?: string;
    durationSec?: number;
  }
) {
  const def = getModelDefinition(modelId);

  // 1. Validate resolution against model catalog
  const matchedRes = opts?.resolution
    ? def.resolutions.find(
        (r) => r.toLowerCase() === opts.resolution!.toLowerCase()
      )
    : undefined;
  const resolution = matchedRes || def.defaultResolution;

  // 2. Validate aspect ratio against model catalog
  const matchedRatio =
    opts?.aspectRatio && opts.aspectRatio !== 'Auto'
      ? def.aspectRatios.find((r) => r === opts.aspectRatio)
      : undefined;
  const aspectRatio = matchedRatio || def.defaultAspectRatio;

  // 3. Validate duration against resolution-constrained allowed durations
  let durationSec: number | undefined;
  if (def.mediaType === 'video') {
    const allowed = getAllowedDurationsForModel(def, resolution);
    if (opts?.durationSec && allowed.includes(opts.durationSec)) {
      durationSec = opts.durationSec;
    } else if (opts?.durationSec && allowed.length > 0) {
      // Clamp cleanly to the nearest allowed duration <= requested (e.g. LTX 1440p 16s -> 10s)
      const lowerOrEqual = allowed.filter((d) => d <= opts.durationSec!);
      durationSec =
        lowerOrEqual.length > 0
          ? lowerOrEqual[lowerOrEqual.length - 1]
          : allowed[0];
    } else if (def.defaultDurationSec && allowed.includes(def.defaultDurationSec)) {
      durationSec = def.defaultDurationSec;
    } else {
      durationSec = allowed[0] || def.defaultDurationSec;
    }
  }

  // 4. Single-truth credit calculation from normalized final parameters
  const baseCredits = getResolutionBaseCredits(def, resolution);
  let credits = baseCredits;
  let durationMultiplier = 1;

  if (
    def.mediaType === 'video' &&
    !def.flatDurationPricing &&
    durationSec &&
    def.defaultDurationSec
  ) {
    durationMultiplier = durationSec / def.defaultDurationSec;
    credits = Math.round(baseCredits * durationMultiplier);
  }

  return {
    def,
    aspectRatio,
    resolution,
    durationSec,
    baseCredits,
    credits: Math.max(1, Math.round(credits)),
    durationMultiplier,
    flatDurationPricing: Boolean(def.flatDurationPricing),
  };
}

export function estimateModelCredits(
  modelId: string,
  resolution?: string,
  durationSec?: number
): number {
  return normalizeMediaParams(modelId, { resolution, durationSec }).credits;
}

export function listModelsByType(type?: MediaType | 'all'): ModelDefinition[] {
  if (!type || type === 'all') return MODEL_CATALOG;
  return MODEL_CATALOG.filter((m) => m.mediaType === type);
}
