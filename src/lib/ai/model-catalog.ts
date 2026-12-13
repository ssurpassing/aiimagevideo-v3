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
  maxReferences: number;
  promptLimit: number;
  followsInputRatio?: boolean;
  kieRates?: Record<string, number>;
  kiePerReference?: number;
  kieTenSecondRates?: Record<string, number>;
  fixedAppCredits?: Record<string, number>;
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

// Kie rates are per image, per second or per clip (Veo and Seedance).
type ModelSpec = Omit<ModelDefinition, 'protocol' | 'supportsTextToMedia' | 'supportsImageToMedia' |
  'resolutions' | 'creditsByResolution' | 'defaultCredits'>;

function quote(spec: ModelSpec, resolution: string, seconds = spec.defaultDurationSec, refs = 0) {
  if (spec.fixedAppCredits) return spec.fixedAppCredits[resolution];
  const rate = spec.kieRates![resolution];
  const clip = spec.kieTenSecondRates
    ? seconds === 10 ? spec.kieTenSecondRates[resolution] : rate
    : rate * (spec.flatDurationPricing ? 1 : seconds ?? 1);
  return Math.ceil((clip + refs * (spec.kiePerReference ?? 0)) * 1.1 - 1e-8);
}

function defineModel(spec: ModelSpec): ModelDefinition {
  const resolutions = Object.keys(spec.kieRates ?? spec.fixedAppCredits!);
  return {
    ...spec, protocol: 'jobs', resolutions,
    supportsTextToMedia: Boolean(spec.apiModelT2M),
    supportsImageToMedia: Boolean(spec.apiModelI2M),
    creditsByResolution: Object.fromEntries(resolutions.map(r => [r, quote(spec, r)])),
    defaultCredits: quote(spec, spec.defaultResolution),
  };
}

const specs: ModelSpec[] = [
  {
    id: 'nano-banana-3',
    name: 'Nano Banana 3',
    vendor: 'Google',
    mediaType: 'image',
    apiModelT2M: 'nano-banana-3',
    apiModelI2M: 'nano-banana-3',
    maxReferences: 14,
    promptLimit: 20000,
    defaultAspectRatio: '4:5',
    aspectRatios: ['1:1', '2:3', '3:2', '1:4', '4:1', '3:4', '4:3', '4:5', '5:4', '1:8', '8:1', '9:16', '16:9', '21:9'],
    defaultResolution: '2K',
    kieRates: { '1K': 4, '2K': 6, '4K': 9, '8K': 18 },
    badge: 'New 8K Flagship',
    tags: ['8K Crisp', 'Typography', 'Multi-Ref'],
    tagsZh: ['8K 高画质', '文字排版', '多图参考'],
    bestFor: 'Typography, infographics and up to 14 reference images',
    bestForZh: '精准排版、信息图与最多 14 张参考图',
    featured: true,
  },
  {
    id: 'nano-banana-2-1',
    name: 'Nano Banana 2.1',
    vendor: 'Google',
    mediaType: 'image',
    apiModelT2M: 'nano-banana-2-1',
    apiModelI2M: 'nano-banana-2-1',
    maxReferences: 10,
    promptLimit: 20000,
    defaultAspectRatio: '4:5',
    aspectRatios: ['1:1', '2:3', '3:2', '1:4', '4:1', '3:4', '4:3', '4:5', '5:4', '1:8', '8:1', '9:16', '16:9', '21:9'],
    defaultResolution: '2K',
    kieRates: { '1K': 3, '2K': 5, '4K': 8 },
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
    apiModelT2M: 'nano-banana-pro',
    apiModelI2M: 'nano-banana-pro',
    maxReferences: 8,
    promptLimit: 20000,
    defaultAspectRatio: '4:5',
    aspectRatios: ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'],
    defaultResolution: '2K',
    kieRates: { '1K': 8, '2K': 8, '4K': 14 },
    badge: 'Pro Studio',
    bestFor: 'Ultra-sharp 2K/4K luxury product photography & complex editorial compositions',
    bestForZh: '高质感 2K/4K 奢侈品棚拍与复杂商业版式',
  },
  {
    id: 'seedream/5-5',
    name: 'Seedream 5.5',
    vendor: 'ByteDance',
    mediaType: 'image',
    apiModelT2M: 'seedream/5-5-text-to-image',
    apiModelI2M: 'seedream/5-5-image-to-image',
    maxReferences: 10,
    promptLimit: 5000,
    defaultAspectRatio: '3:4',
    aspectRatios: ['1:1', '4:3', '3:4', '16:9', '9:16', '2:3', '3:2', '21:9'],
    defaultResolution: '2K',
    kieRates: { '1K': 3.6, '1.5K': 3.6, '2K': 6.3, '3K': 14.2 },
    kiePerReference: 1.44,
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
    apiModelT2M: 'gpt-image-2-6/flare-text-to-image',
    apiModelI2M: 'gpt-image-2-6/flare-image-to-image',
    maxReferences: 16,
    promptLimit: 32000,
    defaultAspectRatio: '4:5',
    aspectRatios: ['1:1', '3:2', '2:3', '4:3', '3:4', '5:4', '4:5', '16:9', '9:16', '2:1', '1:2', '21:9', '9:21', '3:1', '1:3'],
    defaultResolution: '2K',
    fixedAppCredits: { '1K': 7, '2K': 11, '4K': 20 },
    badge: 'New Text Master',
    tags: ['Typography', '4K Crisp', 'Multi-Ref'],
    tagsZh: ['文字排版', '4K 高画质', '多图融合'],
    bestFor: 'Ad typography and multi-image editing. Fixed app price, variable provider cost.',
    bestForZh: '广告排版与多图编辑。应用按张定价，供应商按用量计费。',
  },
  {
    id: 'gpt-image-2-6/economy',
    name: 'GPT Image 2.6 Eco',
    vendor: 'OpenAI',
    mediaType: 'image',
    apiModelT2M: 'gpt-image-2-6/economy-text-to-image',
    apiModelI2M: 'gpt-image-2-6/economy-image-to-image',
    maxReferences: 16,
    promptLimit: 20000,
    defaultAspectRatio: '1:1',
    aspectRatios: ['1:1', '16:9', '9:16', '3:2', '2:3', '21:9', '4:3'],
    defaultResolution: '1K',
    kieRates: { '1K': 5 },
    badge: 'Eco',
    bestFor: 'Fast budget-friendly OpenAI 2.6 drafts & quick campaign explorations',
    bestForZh: '高性价比 GPT 2.6 快速草图与批量创意测试',
  },
  {
    id: 'kling-4-0/image',
    name: 'Kling Image 4.0',
    vendor: 'Kuaishou',
    mediaType: 'image',
    apiModelT2M: 'kling-4-0/image',
    apiModelI2M: 'kling-4-0/image',
    maxReferences: 10,
    promptLimit: 20000,
    defaultAspectRatio: '3:4',
    aspectRatios: ['9:16', '2:3', '3:4', '1:1', '4:3', '3:2', '16:9', '21:9'],
    defaultResolution: '2k',
    kieRates: { '2k': 11.3, '4k': 17, '8k': 28.3 },
    kiePerReference: 0.5,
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
    apiModelT2M: 'flux-3/klein-text-to-image',
    apiModelI2M: 'flux-3/klein-edit-image',
    maxReferences: 10,
    promptLimit: 5000,
    defaultAspectRatio: '3:4',
    aspectRatios: ['1:1', '4:3', '3:4', '3:2', '2:3', '16:9', '9:16', '21:9', '9:21'],
    defaultResolution: '2K',
    kieRates: { '1K': 1.6, '2K': 2.5, '4K': 6.5 },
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
    apiModelT2M: 'flux1-kontext',
    apiModelI2M: 'flux1-kontext',
    maxReferences: 1,
    promptLimit: 5000,
    defaultAspectRatio: '3:4',
    aspectRatios: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    defaultResolution: 'auto',
    kieRates: { 'auto': 5 },
    badge: 'Edit Pro',
    bestFor: 'Surgical reference-locked product restyling and background swaps',
    bestForZh: '精准锁定商品外观的局部修改与换背景',
  },
  {
    id: 'grok-imagine-image-2-0',
    name: 'Grok Image 2.0',
    vendor: 'xAI',
    mediaType: 'image',
    apiModelT2M: 'grok-imagine-image-2-0/text-to-image',
    apiModelI2M: 'grok-imagine-image-2-0/image-edit',
    maxReferences: 5,
    promptLimit: 8000,
    defaultAspectRatio: '16:9',
    aspectRatios: ['1:1', '2:3', '3:2', '16:9', '9:16'],
    defaultResolution: 'auto',
    kieRates: { 'auto': 4 },
    badge: 'New',
    bestFor: 'Punchy social covers, bold editorial aesthetics & fast image edits',
    bestForZh: 'xAI 2.0 新生图：强冲击力社媒封面与快速视觉改图',
  },
  {
    id: 'qwen3/pro',
    name: 'Qwen Image 3.0 Pro',
    vendor: 'Alibaba',
    mediaType: 'image',
    apiModelT2M: 'qwen3/pro-text-to-image',
    apiModelI2M: 'qwen3/pro-image-to-image',
    maxReferences: 3,
    promptLimit: 5000,
    defaultAspectRatio: '3:4',
    aspectRatios: ['1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16', '21:9'],
    defaultResolution: '2K',
    kieRates: { '1K': 6.4, '2K': 12 },
    kiePerReference: 0.5,
    badge: 'New CN Poster',
    bestFor: 'Top-tier Chinese typography posters, packaging design & clean commercial scenes',
    bestForZh: '通义万相 Qwen 3.0 Pro：顶尖中文海报排版与包装视觉',
  },
  {
    id: 'ideogram/v3-text-to-image',
    name: 'Ideogram V3',
    vendor: 'Ideogram',
    mediaType: 'image',
    apiModelT2M: 'ideogram/v3-text-to-image',
    apiModelI2M: 'ideogram/v3-remix',
    maxReferences: 1,
    promptLimit: 5000,
    defaultAspectRatio: '3:4',
    aspectRatios: ['1:1', '3:4', '4:3', '9:16', '16:9'],
    defaultResolution: 'TURBO',
    kieRates: { 'TURBO': 3.5, 'BALANCED': 7, 'QUALITY': 10 },
    badge: 'Logo & Type',
    bestFor: 'Precision vector logos, Swiss graphic posters & merchandise typography',
    bestForZh: '精准 Logo 徽标、矢量海报与包装字体设计',
  },
  {
    id: 'recraft/remove-background',
    name: 'Recraft Remove BG',
    vendor: 'Recraft',
    mediaType: 'image',
    apiModelI2M: 'recraft/remove-background',
    maxReferences: 1,
    promptLimit: 0,
    defaultAspectRatio: 'auto',
    aspectRatios: ['auto'],
    defaultResolution: 'auto',
    kieRates: { 'auto': 1 },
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
    apiModelI2M: 'topaz/image-upscale',
    maxReferences: 1,
    promptLimit: 0,
    defaultAspectRatio: 'auto',
    aspectRatios: ['auto'],
    defaultResolution: '2x',
    kieRates: { '1x': 10, '2x': 10, '4x': 20 },
    badge: 'Utility',
    tags: ['Image Required', '4K Upscale'],
    tagsZh: ['需上传图片', '高清放大'],
    bestFor: 'Print-ready 2x/4x detail enhancement on generated or uploaded photos',
    bestForZh: '印刷级 2x/4x 无损超清放大（需先上传原图）',
  },
  {
    id: 'veo-3-1',
    name: 'Veo 3.1 Lite',
    vendor: 'Google',
    mediaType: 'video',
    apiModelT2M: 'veo-3-1',
    apiModelI2M: 'veo-3-1',
    maxReferences: 3,
    promptLimit: 5000,
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16'],
    defaultResolution: '720p',
    kieRates: { '720p': 15, '1080p': 22.5, '4k': 75 },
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
    apiModelT2M: 'happywan/video',
    apiModelI2M: 'happywan/video',
    maxReferences: 50,
    promptLimit: 20000,
    defaultAspectRatio: '16:9',
    aspectRatios: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    defaultResolution: '720P',
    kieRates: { '480P': 10, '720P': 20, '1080P': 40 },
    defaultDurationSec: 5,
    durations: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45],
    badge: 'New Flagship Audio',
    tags: ['Native Audio', 'First/Last Frame', 'Long Shot'],
    tagsZh: ['原生音频', '首尾帧', '长镜头'],
    bestFor: 'Brand-new Alibaba flagship: 2–45s native audio, multi-reference & cinematic storytelling',
    bestForZh: '阿里 12 月最新旗舰：原生音频、多参考一致性与 2–45 秒叙事大片',
  },
  {
    id: 'kling-4.0/reference-to-video',
    name: 'Kling 4.0 Reference',
    vendor: 'Kuaishou',
    mediaType: 'video',
    apiModelT2M: 'kling-4.0/reference-to-video',
    apiModelI2M: 'kling-4.0/reference-to-video',
    maxReferences: 10,
    promptLimit: 8000,
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16', '1:1', '21:9', '4:3', '3:4'],
    defaultResolution: '720p',
    kieRates: { '720p': 28.5, '1080p': 42.5, '4k': 99 },
    defaultDurationSec: 5,
    durations: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30],
    badge: 'Kling 4.0 4K',
    bestFor: 'Next-gen physics, fluid splashes, multi-image reference lock & up to 4K HDR',
    bestForZh: '可灵 4.0 旗舰：流体物理、多图主体锁定，最高 4K 商业质感',
  },
  {
    id: 'kling-4.0/keyframe-to-video',
    followsInputRatio: true,
    name: 'Kling 4.0 Keyframe',
    vendor: 'Kuaishou',
    mediaType: 'video',
    apiModelT2M: 'kling-4.0/keyframe-to-video',
    apiModelI2M: 'kling-4.0/keyframe-to-video',
    maxReferences: 10,
    promptLimit: 8000,
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16', '1:1', '21:9', '4:3', '3:4'],
    defaultResolution: '720p',
    kieRates: { '720p': 28.5, '1080p': 42.5, '4k': 99 },
    defaultDurationSec: 5,
    durations: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30],
    badge: 'First/Last Frame',
    tags: ['First/Last Frame', '4K', 'Physics'],
    tagsZh: ['首尾帧', '4K 高画质', '电影物理'],
    bestFor: 'Precision first-frame & last-frame commercial product reveals and smooth transitions',
    bestForZh: '可灵 4.0 关键帧：精准首尾帧衔接、商品揭幕与丝滑转场',
  },
  {
    id: 'kling-3.0-omni',
    followsInputRatio: true,
    name: 'Kling O3 Omni',
    vendor: 'Kuaishou',
    mediaType: 'video',
    apiModelT2M: 'kling-3.0-omni/text-to-video',
    apiModelI2M: 'kling-3.0-omni/image-to-video',
    maxReferences: 2,
    promptLimit: 3072,
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16', '1:1'],
    defaultResolution: '720p',
    kieRates: { '720p': 20.2, '1080p': 25.2, '4k': 75.5 },
    defaultDurationSec: 5,
    durations: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    badge: 'Multi-Shot',
    bestFor: 'Kling O3 all-in-one commercial video with audio & multi-shot camera choreography',
    bestForZh: '可灵 O3 全能版：支持原生声效、多镜头叙事与高转化商业短片',
  },
  {
    id: 'google/gemini-omni-flash-1-2',
    name: 'Gemini Omni 1.2 Flash',
    vendor: 'Google',
    mediaType: 'video',
    apiModelT2M: 'google/gemini-omni-flash-1-2',
    apiModelI2M: 'google/gemini-omni-flash-1-2',
    maxReferences: 6,
    promptLimit: 20000,
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16'],
    defaultResolution: '360p',
    kieRates: { '360p': 4, '720p': 9, '1080p': 10, '4k': 22 },
    defaultDurationSec: 5,
    durations: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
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
    apiModelT2M: 'wan/3-0-video',
    apiModelI2M: 'wan/3-0-video',
    maxReferences: 10,
    promptLimit: 20000,
    defaultAspectRatio: '9:16',
    aspectRatios: ['16:9', '4:3', '1:1', '3:4', '9:16'],
    defaultResolution: '720P',
    kieRates: { '480P': 8, '720P': 16, '1080P': 32 },
    defaultDurationSec: 5,
    durations: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30],
    badge: 'E-Com Value',
    bestFor: 'High-volume TikTok Shop & Xiaohongshu product demos with crisp textures',
    bestForZh: '电商带货短视频、小红书种草体验与高性价比 1080p 渲染',
  },
  {
    id: 'minimax-h3/text-to-video',
    followsInputRatio: true,
    name: 'MiniMax H3 (Hailuo 03)',
    vendor: 'MiniMax',
    mediaType: 'video',
    apiModelT2M: 'minimax-h3/text-to-video',
    apiModelI2M: 'minimax-h3/image-to-video',
    maxReferences: 2,
    promptLimit: 7000,
    defaultAspectRatio: '16:9',
    aspectRatios: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    defaultResolution: '768P',
    kieRates: { '768P': 8, '2K': 13 },
    kiePerReference: 4,
    defaultDurationSec: 6,
    durations: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    badge: '3D & Hardware',
    bestFor: 'Exploded 3D hardware animations, dramatic camera sweeps & clean physics',
    bestForZh: '海螺 H3：3D 工业爆炸组装动画、精准镜头运动与原生声效',
  },
  {
    id: 'grok-imagine-video-1-5-preview',
    name: 'Grok Video 1.5',
    vendor: 'xAI',
    mediaType: 'video',
    apiModelI2M: 'grok-imagine-video-1-5-preview',
    maxReferences: 1,
    promptLimit: 4096,
    defaultAspectRatio: '16:9',
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'],
    defaultResolution: '720p',
    kieRates: { '480p': 2.4, '720p': 4.5, '1080p': 8 },
    defaultDurationSec: 8,
    durations: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    badge: 'New I2V + Audio',
    tags: ['Image Required', 'Native Audio', 'I2V'],
    tagsZh: ['需上传图片', '原生音频', '图生视频'],
    bestFor: 'Motion from a single image',
    bestForZh: '单张参考图生成短视频',
  },
  {
    id: 'ltx/2-5-fast',
    followsInputRatio: true,
    name: 'LTX 2.5 Fast',
    vendor: 'Lightricks',
    mediaType: 'video',
    apiModelT2M: 'ltx/2-5-fast-text-to-video',
    apiModelI2M: 'ltx/2-5-fast-image-to-video',
    maxReferences: 1,
    promptLimit: 5000,
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16', '1:1', '3:2', '2:3'],
    defaultResolution: '720p',
    kieRates: { '720p': 10.8, '1080p': 15.6, '1440p': 22.8 },
    defaultDurationSec: 6,
    durations: [6, 8, 10, 12, 14, 16, 18, 20],
    maxDurationByResolution: { '1440p': 10 },
    badge: '20s Audio',
    tags: ['Native Audio', '1440p', 'Long Shot'],
    tagsZh: ['原生音频', '1440p 高清', '长镜头'],
    bestFor: 'Long-form 6–20s cinematic audio-video clips (up to 10s at 1440p)',
    bestForZh: 'Lightricks LTX 2.5：支持 6–20 秒连贯有声镜头（1440p 最高 10 秒）',
  },
  {
    id: 'bytedance/seedance-v1-pro-fast',
    name: 'Seedance 1.0 Pro Fast',
    vendor: 'ByteDance',
    mediaType: 'video',
    apiModelI2M: 'bytedance/v1-pro-fast-image-to-video',
    maxReferences: 1,
    promptLimit: 10000,
    defaultAspectRatio: '9:16',
    aspectRatios: ['16:9', '9:16', '1:1'],
    defaultResolution: '720p',
    kieRates: { '720p': 16, '1080p': 36 },
    defaultDurationSec: 5,
    durations: [5, 10],
    kieTenSecondRates: { '720p': 36, '1080p': 72 },
    badge: 'ByteDance Eco',
    bestFor: 'Fast budget-friendly lifestyle reels & rapid motion ideation',
    bestForZh: '字节高性价比快速短视频与种草动效测试',
  },
  {
    id: 'pixverse-v6-max/text-to-video',
    followsInputRatio: true,
    name: 'PixVerse V6 Max',
    vendor: 'PixVerse',
    mediaType: 'video',
    apiModelT2M: 'pixverse-v6-max/text-to-video',
    apiModelI2M: 'pixverse-v6-max/image-to-video',
    maxReferences: 1,
    promptLimit: 5000,
    defaultAspectRatio: '9:16',
    aspectRatios: ['16:9', '4:3', '1:1', '3:4', '9:16', '2:3', '3:2', '21:9'],
    defaultResolution: '720p',
    kieRates: { '360p': 4.8, '540p': 7.2, '720p': 8.8, '1080p': 17.6 },
    defaultDurationSec: 5,
    durations: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    bestFor: 'Stylized creative transitions, anime/3D reels & viral visual effects',
    bestForZh: '风格化创意转场、3D 动画与社媒特效短视频',
  },
  {
    id: 'seedream/5-flash',
    name: 'Seedream 5 Flash',
    vendor: 'ByteDance',
    mediaType: 'image',
    apiModelT2M: 'seedream/5-flash-text-to-image',
    apiModelI2M: 'seedream/5-flash-image-to-image',
    maxReferences: 10,
    promptLimit: 5000,
    defaultAspectRatio: '1:1',
    aspectRatios: ['1:1', '4:3', '3:4', '16:9', '9:16', '2:3', '3:2', '21:9'],
    defaultResolution: '2K',
    kieRates: { '1K': 3.24, '1.5K': 3.24, '2K': 3.24 },
    bestFor: 'Fast drafts and reference-based edits',
    bestForZh: '快速草图与多图编辑',
  },
  {
    id: 'minimax-h3/image',
    name: 'MiniMax H3 Image',
    vendor: 'MiniMax',
    mediaType: 'image',
    apiModelT2M: 'minimax-h3/text-to-image',
    apiModelI2M: 'minimax-h3/image-edit',
    maxReferences: 16,
    promptLimit: 5000,
    defaultAspectRatio: '1:1',
    aspectRatios: ['1:1', '5:4', '4:3', '3:2', '16:9', '21:9', '4:5', '3:4', '2:3', '9:16'],
    defaultResolution: '2K',
    kieRates: { '1K': 1.8, '2K': 1.8, '4K': 5.5 },
    kiePerReference: 0.5,
    bestFor: 'Affordable product shots and multi-image compositions',
    bestForZh: '低成本商品图与多图合成',
  },
  {
    id: 'kling-4.0/flash-keyframe-to-video',
    followsInputRatio: true,
    name: 'Kling 4.0 Flash',
    vendor: 'Kuaishou',
    mediaType: 'video',
    apiModelT2M: 'kling-4.0/flash-keyframe-to-video',
    apiModelI2M: 'kling-4.0/flash-keyframe-to-video',
    maxReferences: 1,
    promptLimit: 8000,
    defaultAspectRatio: '16:9',
    aspectRatios: ['16:9', '9:16', '1:1', '21:9', '4:3', '3:4'],
    defaultResolution: '720p',
    kieRates: { '720p': 17 },
    defaultDurationSec: 5,
    durations: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    bestFor: 'Fast motion studies with an optional first frame',
    bestForZh: '快速动态预览与首帧控制',
  },
  {
    id: 'kling/v3-turbo',
    followsInputRatio: true,
    name: 'Kling V3 Turbo',
    vendor: 'Kuaishou',
    mediaType: 'video',
    apiModelT2M: 'kling/v3-turbo-text-to-video',
    apiModelI2M: 'kling/v3-turbo-image-to-video',
    maxReferences: 1,
    promptLimit: 2500,
    defaultAspectRatio: '16:9',
    aspectRatios: ['1:1', '9:16', '16:9'],
    defaultResolution: '720p',
    kieRates: { '720p': 20.2, '1080p': 25.2 },
    defaultDurationSec: 5,
    durations: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    bestFor: 'Short video with a single subject reference',
    bestForZh: '短视频与单图主体动效',
  },
];

export const MODEL_CATALOG = specs.map(defineModel);
export const MAX_REFERENCES = Math.max(...MODEL_CATALOG.map(m => m.maxReferences));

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

export function findModel(modelId: string) {
  return MODEL_MAP.get(modelId) ?? MODEL_MAP.get(MODEL_ALIASES[modelId]) ??
    MODEL_CATALOG.find(m => m.apiModelT2M === modelId || m.apiModelI2M === modelId);
}

export function getModelDefinition(modelId?: string | null): ModelDefinition {
  return (modelId && findModel(modelId)) || MODEL_MAP.get('nano-banana-3')!;
}

export function isLegacyModelAlias(modelId?: string | null): boolean {
  if (!modelId) return false;
  return !MODEL_MAP.has(modelId) && Boolean(MODEL_ALIASES[modelId]);
}

export function getAllowedDurationsForModel(
  def: ModelDefinition,
  resolution?: string,
  referenceCount = 0,
  usesFrames = false
): number[] {
  if (def.mediaType !== 'video') return [];
  const all = def.durations || (def.defaultDurationSec ? [def.defaultDurationSec] : []);
  if (def.id === 'veo-3-1' && referenceCount > 2) return [8];
  if (def.id === 'google/gemini-omni-flash-1-2' && usesFrames && referenceCount === 2)
    return all.filter(d => d <= 10);
  if (def.id === 'kling-4.0/keyframe-to-video') return all.filter(d => d + 1 >= Math.min(referenceCount, def.maxReferences));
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
    referenceCount?: number;
    usesFrames?: boolean;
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
  const aspectRatio = def.followsInputRatio && opts?.referenceCount
    ? 'auto' : matchedRatio || def.defaultAspectRatio;

  // 3. Validate duration against resolution-constrained allowed durations
  let durationSec: number | undefined;
  if (def.mediaType === 'video') {
    const allowed = getAllowedDurationsForModel(def, resolution, opts?.referenceCount, opts?.usesFrames);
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
  const credits = quote(def, resolution, durationSec, opts?.referenceCount);
  const durationMultiplier = credits / baseCredits;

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
  durationSec?: number,
  referenceCount?: number
): number {
  return normalizeMediaParams(modelId, { resolution, durationSec, referenceCount }).credits;
}

export function listModelsByType(type?: MediaType | 'all'): ModelDefinition[] {
  if (!type || type === 'all') return MODEL_CATALOG;
  return MODEL_CATALOG.filter((m) => m.mediaType === type);
}
