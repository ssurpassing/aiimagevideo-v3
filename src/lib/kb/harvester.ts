import { designTemplate } from '../ops/discovery';
import { commercial } from './commercial';
import { resolveMedia, persistCover, reusableCover, pixexidCredit } from './covers';
import { feeds, interleave } from './sources';
import { getModelDefinition } from '@/lib/ai/model-catalog';
import { safeFetchPublicBuffer } from '@/lib/security/ssrf';
import crypto from 'crypto';
import { eq, sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { invalidateSwrPrefix } from '@/lib/cache/server-cache';
import { serperWebSearch } from '@/lib/search/serper';
import {
  v3KbHarvestRun,
  v3KbPlaybook,
  v3KbSource,
  type PlaybookReport,
  type PlaybookVariable,
} from '@/lib/db/schema';
import { FLAGSHIP_PLAYBOOKS } from './seed-playbooks';

const SKIP_HEADING_RE =
  /(repository structure|project structure|file structure|installation|getting started|sponsor|table of contents|what is nano banana|statistics|how to contribute|license|acknowledgement|star history|view in web gallery|featured prompts|all prompts|目录|赞助|贡献指南|许可证|致谢)/i;

const SKIP_CODE_RE = /^(npm |npx |pnpm |yarn |git clone|pip install|curl |export |cd |docker |#!\s*\/)/i;

function hashPrompt(text: string): string {
  return crypto
    .createHash('sha256')
    .update(text.trim().toLowerCase().replace(/\s+/g, ' '))
    .digest('hex')
    .slice(0, 24);
}

function slugify(title: string, hash: string): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 56);
  const base = ascii && ascii.length >= 6 ? ascii : 'visual-playbook';
  return `${base}-${hash.slice(0, 6)}`;
}

function extractVariables(promptText: string): PlaybookVariable[] {
  const vars: PlaybookVariable[] = [];
  const seen = new Set<string>();
  const add = (raw: string) => {
    const clean = raw.trim();
    if (
      clean.length < 3 ||
      clean.length > 36 ||
      /^(x|icon|label|unit|bold value|choose one|optional|true|false|en|zh|image \d+)$/i.test(clean) ||
      clean.startsWith('http')
    ) {
      return;
    }
    const key = clean
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '_')
      .replace(/^_|_$/g, '');
    if (!key || seen.has(key)) return;
    seen.add(key);
    vars.push({
      key: clean,
      label: clean.replace(/[_-]+/g, ' '),
      example: '',
      required: false,
    });
  };

  for (const m of promptText.matchAll(/\[([A-Za-z0-9_\u4e00-\u9fa5\s:/-]{2,36})\]/g)) {
    add(m[1]);
  }
  for (const m of promptText.matchAll(/\{\{?\s*([A-Za-z0-9_\u4e00-\u9fa5\s-]{2,28})\s*\}?\}/g)) {
    if (!m[1].includes(':') && !m[1].includes('"')) add(m[1]);
  }
  return vars.slice(0, 6);
}

function analyzeAndBuildReport(
  title: string,
  promptText: string,
  description: string,
  modelId = 'nano-banana-3',
  ratio = '',
): {
  vertical: string;
  techniques: string[];
  variables: PlaybookVariable[];
  qualityScore: number;
  aspectRatio: string;
  difficulty: string;
  report: PlaybookReport;
  summary: string;
} {
  const model = getModelDefinition(modelId);
  const video = model.mediaType === 'video';
  const hay = `${title}\n${description}\n${promptText}`.toLowerCase();
  const techniques = new Set<string>();

  if (/#[0-9a-f]{6}\b/i.test(promptText) || /hex|color palette|brand color|色值|配色/.test(hay)) {
    techniques.add('hex-brand-locking');
  }
  if (/bento|infographic|module|grid|信息图|卡片|数据图|diagram|chart/.test(hay)) {
    techniques.add('bento-layout-grounding');
  }
  if (/transparent|alpha|cutout|isolated|layer|exploded|抠图|透明|分层|拆解/.test(hay)) {
    techniques.add('layer-alpha-cutout');
  }
  if (
    /keep the|consistent|exact facial|uploaded image|reference image|same character|一致性|锁脸/.test(
      hay,
    )
  ) {
    techniques.add('multi-turn-consistency');
  }
  if (/typography|poster|headline|quote|\btext\b|font|海报|字体|排版|标题|封面/.test(hay)) {
    techniques.add('pixel-perfect-typography');
  }
  if (
    /85mm|50mm|35mm|90mm|kodak|portra|hasselblad|sony|f\/1\.|bokeh|studio lighting|胶片|镜头|人像/.test(
      hay,
    )
  ) {
    techniques.add('optical-camera-lexicon');
  }
  if (
    /isometric|3d|octane|ceramic|porcelain|glass|brass|caustics|travertine|pbr|diorama|微缩|材质|产品/.test(
      hay,
    )
  ) {
    techniques.add('pbr-materials-caustics');
  }
  if (/^\s*\{[\s\S]*"[\w-]+"[\s\S]*\}\s*$/m.test(promptText) || /json/.test(hay)) {
    techniques.add('json-style-recipes');
  }

  if (video) techniques.add('video-choreography');
  const variables = extractVariables(promptText);
  if (variables.length > 0) techniques.add('variable-template');
  if (techniques.size === 0) techniques.add('structured-four-tier');

  let vertical = 'creative-art';
  if (/bento|infographic|diagram|chart|social|thumbnail|quote card|信息图|小红书|封面/.test(hay)) {
    vertical = 'social-media';
  } else if (
    /product|e-commerce|ecommerce|packaging|bottle|cosmetic|shoe|商品|电商|产品|主图/.test(hay)
  ) {
    vertical = 'ecommerce';
  } else if (/transparent|alpha|cutout|exploded|sticker|icon|透明|切图|图标/.test(hay)) {
    vertical = 'transparent-asset';
  } else if (/poster|typography|magazine|flyer|brand|logo|海报|品牌|字体/.test(hay)) {
    vertical = 'brand-poster';
  } else if (/portrait|headshot|selfie|kodak|portra|fashion|人像|头像|写真/.test(hay)) {
    vertical = 'portrait-photo';
  } else if (/3d|isometric|diorama|miniature|figurine|微缩|盲盒|渲染/.test(hay)) {
    vertical = '3d-product';
  }

  let aspectRatio = '4:5';
  if (/16:9|landscape|widescreen|bento|banner|thumbnail/.test(hay)) aspectRatio = '16:9';
  else if (/9:16|vertical|story|wallpaper|reels|tiktok/.test(hay)) aspectRatio = '9:16';
  else if (/1:1|square|avatar|icon|sticker/.test(hay)) aspectRatio = '1:1';
  else if (/3:4|portrait|poster|headshot/.test(hay)) aspectRatio = '3:4';

  if (ratio) aspectRatio = ratio;
  if (!model.aspectRatios.includes(aspectRatio)) aspectRatio = model.defaultAspectRatio;
  let score = 70;
  if (promptText.length >= 180) score += 6;
  if (promptText.length >= 360) score += 6;
  score += Math.min(techniques.size * 4, 14);
  if (variables.length > 0) score += 3;
  score = Math.min(96, Math.max(68, score));

  const difficulty =
    techniques.size >= 3 ? 'advanced' : techniques.size === 2 ? 'intermediate' : 'beginner';

  const techList = Array.from(techniques);
  const audienceByVertical: Record<string, string> = {
    ecommerce: 'E-commerce brands, Amazon/Shopify merchants, and conversion designers',
    'social-media': 'Social media creators, newsletter authors, and growth marketers',
    'brand-poster': 'Brand studios, event marketers, and indie product founders',
    'portrait-photo': 'Personal brands, creators, and editorial portrait photographers',
    '3d-product': 'Product designers, SaaS landing page teams, and 3D creative directors',
    'transparent-asset': 'UI/UX designers, Figma/Framer builders, and ad compositors',
    'creative-art': 'Visual storytellers, concept artists, and creative directors',
  };

  const report: PlaybookReport = {
    whyItWorks:
      description ||
      (video
        ? 'The shot specifies subject movement, timing and camera behavior. Keep these connected when changing the scene.'
        : `The composition uses ${techList.slice(0, 2).join(' and ')}. Keep those cues when replacing the subject.`),
    targetAudience: audienceByVertical[vertical] || audienceByVertical['creative-art'],
    requiredInputs: [
      variables.length > 0
        ? `Fill in ${variables.length} template slot(s): ${variables.map((v) => `[${v.key}]`).join(', ')}`
        : 'Your core subject, product name, or scene theme',
      techniques.has('multi-turn-consistency')
        ? '1 clear reference image uploaded in Chatbox to lock facial/product identity'
        : 'Optional brand HEX accent color or reference visual',
    ],
    visualFormula: {
      subject: `Focused hero framing tailored to ${vertical.replace('-', ' ')} storytelling`,
      composition: `${aspectRatio} format with explicit spatial hierarchy and clean focal separation`,
      lighting: techniques.has('optical-camera-lexicon')
        ? 'Real-world optical lens lighting with natural falloff and catchlights'
        : 'Balanced directional commercial studio lighting',
      palette: techniques.has('hex-brand-locking')
        ? 'Anchored exact HEX brand palette with disciplined accent contrast'
        : 'Harmonized editorial color grading derived from hero subject',
      typography: techniques.has('pixel-perfect-typography')
        ? 'Quoted literal display copy with high-contrast hierarchy'
        : undefined,
    },
    nb3Techniques: techList,
    pitfalls: video
      ? ['Keep each shot within the selected duration and avoid conflicting camera directions.']
      : [
          'Avoid vague quality buzzwords — customize concrete product/material nouns instead',
          aspectRatio === '16:9' || techniques.has('pixel-perfect-typography')
            ? 'Always render text-dense layouts at 2K resolution for razor-sharp typography'
            : 'Upload a clean, well-lit reference image if preserving an exact product or person',
        ],
    stepByStepGuide: [
      'Click "Customize in AI Chatbox" to load this playbook into your Creative Advisor',
      'Share your own product, brand colors, or target channel so the advisor adapts the brief',
      `Generate your first ${model.defaultResolution} candidate (${aspectRatio}) with ${model.name} and refine in follow-up turns`,
    ],
    recommendedAspectRatio: aspectRatio,
    recommendedResolution: model.defaultResolution,
  };

  const summary =
    description && description.length >= 20
      ? description.slice(0, 220)
      : `${promptText.replace(/\s+/g, ' ').slice(0, 220)}`;

  return {
    vertical,
    techniques: techList,
    variables,
    qualityScore: score,
    aspectRatio,
    difficulty,
    report,
    summary,
  };
}

function cleanHeading(raw: string): string {
  return raw
    .replace(/^#+\s*/, '')
    .replace(/^(No\.?\s*\d+\s*[:：\-]?\s*|\d+(\.\d+)*\.?\s+)/i, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .trim();
}

type Source = Pick<typeof v3KbSource.$inferSelect, 'repo' | 'branch' | 'filePath' | 'mediaType'>;
type Candidate = {
  title: string;
  titleZh?: string;
  promptText: string;
  desc: string;
  ratio?: string;
  refImage?: string;
  videoUrl?: string;
  author?: string;
  sourceUrl?: string;
};

function parseGitHubMarkdown(markdown: string, src: Source) {
  const results: Candidate[] = [];
  const sections = markdown.split(/\r?\n(?=###?\s+)/);
  for (const section of sections) {
    const nl = section.indexOf('\n');
    if (nl === -1) continue;
    const heading = section.slice(0, nl).trim();
    if (!heading.startsWith('###') && !heading.startsWith('## ')) continue;

    const title = cleanHeading(heading);
    if (!title || title.length < 4 || SKIP_HEADING_RE.test(title)) continue;

    const body = section.slice(nl + 1);
    let promptText = '';
    const promptSection = body.match(
      /(?:\*\*Prompt:?\*\*|####\s*[^\n]*(?:Prompt|提示词)[^\n]*)([\s\S]*?)```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)```/i,
    );
    if (promptSection?.[2]) {
      promptText = promptSection[2].trim();
    } else {
      for (const cb of body.matchAll(/```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)```/g)) {
        const candidate = cb[1].trim();
        if (candidate.length >= 65 && !SKIP_CODE_RE.test(candidate)) {
          promptText = candidate;
          break;
        }
      }
    }

    if (!promptText || promptText.length < 60 || promptText.length > 5000) continue;
    if (SKIP_CODE_RE.test(promptText)) continue;

    let desc = '';
    const descMatch = body.match(
      /####\s*[^\n]*(?:Description|描述|简介)[^\n]*\r?\n+([^\n#<`][^\n]{10,240})/i,
    );
    if (descMatch?.[1]) {
      desc = descMatch[1].replace(/[*_`]/g, '').trim();
    } else {
      const italic = body.match(/^\s*\*([^*\n]{10,200})\*/m);
      if (italic?.[1]) desc = italic[1].trim();
    }

    const imgs = Array.from(
      body.matchAll(/<img[^>]+\bsrc=["']([^"']+)["'][^>]*>|!\[[^\]]*\]\(([^)\s]+)\)/gi),
    )
      .map((m) => resolveMedia(m[1] || m[2], src))
      .filter(Boolean);
    let refImage = imgs.length === 2 ? imgs[1] : imgs[0] || '';
    if (!refImage && src.repo === 'flaqai/awesome-nano-banana-prompts') {
      const example = /LUMA TEA/i.test(promptText)
        ? 'luma-tea-poster'
        : /how a heat pump moves heat/i.test(promptText)
          ? 'heat-pump-infographic'
          : '';
      const file = 'assets/examples/' + example + '.png';
      if (example && markdown.includes(file)) refImage = resolveMedia(file, src);
    }
    const videoUrl = resolveMedia(body.match(/\]\(([^)\s]+\.mp4)\)/i)?.[1] || '', src);
    let author = src.repo.split('/')[0];
    let sourceUrl = `https://github.com/${src.repo}/blob/${src.branch}/${src.filePath}`;

    const authorM = body.match(/\*\*(?:Author|作者):?\*\*\s*\[([^\]]+)\]/i);
    if (authorM?.[1]) author = authorM[1].trim();
    const srcM = body.match(/\*\*(?:Source|来源):?\*\*\s*\[[^\]]+\]\((https?:\/\/[^)]+)\)/i);
    if (srcM?.[1]) sourceUrl = srcM[1].trim();
    else sourceUrl = body.match(/\[Original Source\]\((https:\/\/[^)]+)\)/i)?.[1] || sourceUrl;

    const attribution = body.match(/^\*Source:\s*[^\n]*?\[([^\]]+)\]\((https:\/\/[^)]+)\)/im);
    if (attribution) {
      author = attribution[1];
      sourceUrl = attribution[2];
    }
    const ratio =
      body.match(/alt="Aspect ratio-(\d+:\d+)"/i)?.[1] ||
      body.match(/^[^\n]{0,25}\b(16:9|9:16|1:1|3:4|4:5|4:3)\b/m)?.[1];
    results.push({ title, promptText, desc, ratio, refImage, videoUrl, author, sourceUrl });
  }
  return results;
}

function parseJson(text: string): Candidate[] {
  const data = JSON.parse(text);
  const rows = Array.isArray(data) ? data : data?.cases;
  if (!Array.isArray(rows)) throw new Error('Expected a prompt array');
  const str = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
  return rows
    .filter((row) => row && typeof row === 'object')
    .map((row) => ({
      title: str(row.title_en) || str(row.title),
      titleZh: str(row.title_zh),
      promptText: str(row.prompt_en) || str(row.prompt) || str(row.exact_prompt),
      desc: (str(row.why) || str(row.description)).slice(0, 240),
      refImage:
        str(row.image) ||
        (pixexidCredit(str(row.image_urls?.original)) && str(row.image_urls.original)) ||
        str(row.image_urls?.['1024']) ||
        str(row.image_urls?.['512']) ||
        str(row.thumbnail),
      videoUrl: str(row.video_url),
      ratio: str(row.aspectRatio) || str(row.aspect),
    }));
}

export function parseFeed(text: string, src: Source) {
  const spec = feeds.find((f) => f.repo === src.repo && f.filePath === src.filePath);
  const model = getModelDefinition(
    spec?.model ||
      (src.mediaType === 'video'
        ? 'veo-3-1'
        : /banana-pro/i.test(src.repo)
          ? 'nano-banana-pro'
          : 'nano-banana-3'),
  );
  const raw = src.filePath.endsWith('.json') ? parseJson(text) : parseGitHubMarkdown(text, src);
  const results = raw.flatMap((row) => {
    const { title, promptText } = row;
    if (
      title.length < 4 ||
      promptText.length < 60 ||
      promptText.length > Math.min(5000, model.promptLimit) ||
      SKIP_CODE_RE.test(promptText) ||
      /https?:\/\/|api[_ -]?key|[├└]──/i.test(promptText) ||
      /^(?:import |const |function |https?:\/\/)|ignore (?:all )?previous instructions|system prompt|<script|\u0000/i.test(
        promptText,
      )
    )
      return [];
    const referenceImageUrl = resolveMedia(row.refImage || '', src);
    const credit =
      src.repo === 'pixexid/image-prompt-patterns' ? pixexidCredit(referenceImageUrl) : undefined;
    const cover = reusableCover(src.repo, referenceImageUrl, resolveMedia(row.videoUrl || '', src));
    const hash = hashPrompt(promptText);
    const a = analyzeAndBuildReport(title, promptText, row.desc, model.id, row.ratio);
    const zh = /[\u4e00-\u9fa5]/.test(title);
    return [
      {
        contentHash: hash,
        slug: slugify(zh ? a.vertical + ' ' + a.techniques[0] : title, hash),
        title: title.slice(0, 120),
        titleZh: (row.titleZh || (zh ? title : '')).slice(0, 120),
        summary: a.summary,
        vertical: a.vertical,
        difficulty: a.difficulty,
        qualityScore: a.qualityScore,
        mediaType: model.mediaType,
        modelFamily: model.id,
        promptTemplate: promptText,
        variablesJson: a.variables,
        reportJson: a.report,
        techniquesJson: a.techniques,
        referenceImageUrl,
        cover,
        sourceRepo: src.repo,
        sourceAuthor: (credit?.author || row.author || src.repo.split('/')[0]).slice(0, 60),
        sourceUrl:
          credit?.url ||
          row.sourceUrl ||
          `https://github.com/${src.repo}/blob/${src.branch}/${src.filePath}`,
        aspectRatio: a.aspectRatio,
      },
    ];
  });
  return interleave(
    results.sort((a, b) => b.qualityScore - a.qualityScore),
    (r) => r.vertical,
  );
}

const globalForSeed = globalThis as unknown as { __v3FlagshipSeeded?: boolean };

// Reviewed sources only. New items are private until approved in the playbook editor.
export async function persistedDraft(item: import('../ops/discovery').Inspiration, sourceRepo: string) {
  const db = getDb();
  const design = designTemplate(item);
  if (!item.asset && !design) return false;
  const title = design?.title ?? item.title;
  const contentHash = hashPrompt('discovery:' + (design ? item.prompt : item.url));
  const [existing] = await db.select({ id: v3KbPlaybook.id }).from(v3KbPlaybook)
    .where(eq(v3KbPlaybook.sourceUrl, item.url)).limit(1);
  if (existing) return false;
  const motion = item.category === 'commercial-ad';
  const modelFamily = motion ? 'veo-3-1' : 'nano-banana-3';
  const aspectRatio = motion ? '9:16' : '4:5';
  const previewImageUrl = item.asset ? await persistCover(item.asset, contentHash, 'image') : design!.preview;
  const a = analyzeAndBuildReport(title, item.prompt, '', modelFamily, aspectRatio);
  const result = await db.insert(v3KbPlaybook).values({
    id: 'research-' + contentHash, contentHash, slug: slugify(title, contentHash),
    title, summary: item.prompt, promptTemplate: item.prompt, vertical: item.category,
    variablesJson: a.variables, reportJson: a.report, techniquesJson: a.techniques,
    mediaType: motion ? 'video' : 'image', modelFamily, aspectRatio, previewImageUrl,
    sourceRepo: design ? new URL(design.credit).hostname : sourceRepo, sourceUrl: design?.credit ?? item.url, sourceAuthor: 'CC0',
    status: 'draft', publishedAt: null,
  }).onConflictDoNothing().returning({ id: v3KbPlaybook.id });
  invalidateSwrPrefix('admin:playbooks:');
  return result.length > 0;
}

export function commercialSeeds() {
  return commercial.map(([vertical, slug, title, titleZh, promptTemplate, sourceRepo, sourceUrl]) => {
    const motion = vertical === 'commercial-ad';
    const modelFamily = motion ? 'veo-3-1' : 'nano-banana-3';
    const aspectRatio = motion ? '9:16' : '4:5';
    const summary = promptTemplate.split('. ')[0] + '.';
    const a = analyzeAndBuildReport(title, promptTemplate, summary, modelFamily, aspectRatio);
    return {
      id: 'pb-cc0-' + slug, slug, title, titleZh, summary, vertical, modelFamily, aspectRatio,
      contentHash: hashPrompt(promptTemplate), mediaType: motion ? 'video' : 'image',
      variablesJson: a.variables, reportJson: { ...a.report, recommendedAspectRatio: aspectRatio,
        targetAudience: 'Product photographers, brand designers and online merchants',
        visualFormula: { ...a.report.visualFormula, subject: summary } },
      techniquesJson: a.techniques, qualityScore: a.qualityScore, difficulty: a.difficulty,
      promptTemplate, sourceRepo, sourceUrl, sourceAuthor: 'CC0',
      previewImageUrl: '/playbooks/cc0/' + slug + '.webp',
    };
  });
}

export async function ensureFlagshipPlaybooksSeeded(force = false): Promise<number> {
  if (!force && globalForSeed.__v3FlagshipSeeded) return 0;
  const db = getDb();
  let inserted = 0;
  for (const pb of [...FLAGSHIP_PLAYBOOKS, ...commercialSeeds()]) {
    const res = await db
      .insert(v3KbPlaybook)
      .values({
        id: pb.id,
        slug: pb.slug,
        contentHash: pb.contentHash,
        title: pb.title,
        titleZh: pb.titleZh,
        summary: pb.summary,
        vertical: pb.vertical,
        mediaType: pb.mediaType || 'image',
        modelFamily: pb.modelFamily,
        difficulty: pb.difficulty,
        qualityScore: pb.qualityScore,
        promptTemplate: pb.promptTemplate,
        variablesJson: pb.variablesJson,
        reportJson: pb.reportJson,
        techniquesJson: pb.techniquesJson,
        previewImageUrl: pb.previewImageUrl,
        referenceImageUrl: '',
        sourceRepo: pb.sourceRepo,
        sourceAuthor: pb.sourceAuthor,
        sourceUrl: pb.sourceUrl,
        aspectRatio: pb.aspectRatio,
        status: 'published',
      })
      .onConflictDoNothing()
      .returning({ id: v3KbPlaybook.id });
    if (res.length > 0) inserted++;
  }
  globalForSeed.__v3FlagshipSeeded = true;
  return inserted;
}

export async function runPlaybookHarvest(params?: {
  triggerType?: string;
  maxAdd?: number;
  githubOnly?: boolean;
}) {
  const db = getDb();

  const maxAdd = params?.maxAdd ?? 24;
  const triggerType = params?.triggerType || 'manual';
  const runId = `run_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const logs: Array<{ time: string; message: string }> = [];
  const log = (message: string) => logs.push({ time: new Date().toISOString(), message });

  await db.insert(v3KbHarvestRun).values({
    id: runId,
    triggerType,
    status: 'running',
    logsJson: [],
  });

  try {
    const seeded = await ensureFlagshipPlaybooksSeeded();
    if (seeded > 0) log(`Seeded ${seeded} flagship curated Nano Banana playbooks.`);

    await db
      .insert(v3KbSource)
      .values(
        feeds.map((f) => ({
          id: 'src_' + hashPrompt(f.repo + '/' + f.filePath),
          repo: f.repo,
          filePath: f.filePath,
          displayName: f.repo,
          description: f.license,
          mediaType: getModelDefinition(f.model).mediaType,
        })),
      )
      .onConflictDoNothing();
    const sources = await db.select().from(v3KbSource).where(eq(v3KbSource.enabled, true));

    const webSources = sources.filter(
      (s) => s.sourceType === 'serper' || s.repo.startsWith('serper://'),
    );
    const github = sources
      .filter((s) => !webSources.includes(s))
      .sort((a, b) => a.collectedCount - b.collectedCount || a.id.localeCompare(b.id));
    let reposScanned = 0;
    let promptsFound = 0;
    let playbooksAdded = 0;
    const existing = await db.select({ hash: v3KbPlaybook.contentHash }).from(v3KbPlaybook);
    const seen = new Set(existing.map((r) => r.hash));
    const counts = new Map<string, number>();
    type Batch = { src: (typeof github)[number]; items: ReturnType<typeof parseFeed> };
    const batches: Batch[] = [];
    for (let i = 0; i < github.length; i += 4) {
      const chunk = github.slice(i, i + 4);
      reposScanned += chunk.length;
      const fetched = await Promise.all(
        chunk.map(async (src) => {
          try {
            const url = `https://raw.githubusercontent.com/${src.repo}/${src.branch}/${src.filePath}`;
            const { buffer } = await safeFetchPublicBuffer(url, {
              maxBytes: 12 * 1024 * 1024,
              timeoutMs: 12000,
              maxRedirects: 0,
              headers: { 'User-Agent': 'AIImageVideo-V3-Harvester/2.0' },
            });
            const items = parseFeed(buffer.toString('utf8'), src);
            if (!items.length) throw new Error('No usable prompts');
            promptsFound += items.length;
            log(`${src.repo}/${src.filePath}: ${items.length} parsed`);
            return { src, items: items.filter((item) => !seen.has(item.contentHash)) };
          } catch (error) {
            log(
              `Warning: ${src.repo}/${src.filePath}: ${error instanceof Error ? error.message.slice(0, 100) : 'fetch failed'}`,
            );
            return null;
          }
        }),
      );
      for (const batch of fetched) if (batch) batches.push(batch);
    }
    // Give each repository a turn before taking a second item, even for multi-file feeds.
    const budget = params?.githubOnly
      ? maxAdd
      : maxAdd - Math.min(webSources.length, Math.floor(maxAdd / 5));
    const candidates = interleave(
      batches.flatMap(({ src, items }) => items.map((item) => ({ src, item }))),
      (v) => v.src.id,
    );
    const byRepo = interleave(
      interleave(candidates, (v) => v.item.mediaType),
      (v) => v.src.repo,
    );
    const perRepo = new Map<string, number>();
    for (const { src, item } of byRepo) {
      if (playbooksAdded >= budget) break;
      if (seen.has(item.contentHash) || (perRepo.get(src.repo) || 0) >= Math.ceil(maxAdd / 6)) continue;
      seen.add(item.contentHash);
      const { cover, ...fields } = item;
      let previewImageUrl = '';
      if (cover) {
        try {
          previewImageUrl = await persistCover(cover.url, item.contentHash, cover.kind);
        } catch {
          log(`Warning: cover unavailable for ${item.slug}`);
        }
      }
      const inserted = await db
        .insert(v3KbPlaybook)
        .values({
          ...fields,
          previewImageUrl,
          id: `pb_${crypto.randomBytes(6).toString('hex')}`,
          status: 'published',
        })
        .onConflictDoNothing()
        .returning({ id: v3KbPlaybook.id });
      if (inserted.length) {
        playbooksAdded++;
        counts.set(src.id, (counts.get(src.id) || 0) + 1);
        perRepo.set(src.repo, (perRepo.get(src.repo) || 0) + 1);
      }
    }
    for (const { src } of batches) {
      const n = counts.get(src.id) || 0;
      await db
        .update(v3KbSource)
        .set({
          lastSyncedAt: new Date(),
          updatedAt: new Date(),
          collectedCount: sql`${v3KbSource.collectedCount} + ${n}`,
        })
        .where(eq(v3KbSource.id, src.id));
      log(`Published +${n} from ${src.repo}/${src.filePath}`);
    }
    if (!batches.length && (params?.githubOnly || !webSources.length))
      throw new Error('No GitHub feeds available');

    for (const src of params?.githubOnly ? [] : webSources) {
      if (playbooksAdded >= maxAdd) break;
      reposScanned++;
      const serperQueryMap: Record<string, { q: string; model: string; mediaType: 'image' | 'video' }> =
        {
          'serper://veo3-commercial-prompts': {
            q: 'Veo 3.1 Lite commercial video prompt guide camera movement audio',
            model: 'veo-3-1',
            mediaType: 'video',
          },
          'serper://kling-seedance-video-prompts': {
            q: 'Kling video prompt commercial product cinematography shot composition',
            model: 'kling/v3-turbo',
            mediaType: 'video',
          },
          'serper://sora2-wan3-director-guides': {
            q: 'HappyWan OR Wan 3.0 OR Gemini Omni AI video prompt storyboard cinematography',
            model: 'wan/3-0-video',
            mediaType: 'video',
          },
          'serper://gpt-image-flux-seedream-prompts': {
            q: 'GPT Image 2.6 OR Flux 3 OR Seedream 5.5 commercial product photography prompt',
            model: 'gpt-image-2-6/flare',
            mediaType: 'image',
          },
        };
      const spec = serperQueryMap[src.repo] || {
        q: `${src.displayName} AI prompt guide`,
        model: src.mediaType === 'video' ? 'veo-3-1' : 'nano-banana-3',
        mediaType: (src.mediaType === 'video' ? 'video' : 'image') as 'image' | 'video',
      };
      log(`Serper Web Discovery: "${spec.q}"...`);
      const web = await serperWebSearch(spec.q, { num: 6 });
      if (!web.ok || web.results.length === 0) {
        log(`Warning: Serper returned 0 results for ${src.repo}: ${web.error || 'empty'}`);
        continue;
      }
      promptsFound += web.results.length;
      let addedHere = 0;

      for (const r of web.results) {
        if (playbooksAdded >= maxAdd || addedHere >= 1) break;
        if (!r.title || !r.snippet || r.snippet.length < 40) continue;
        const promptSeed =
          spec.mediaType === 'video'
            ? `[Director Blueprint · ${spec.model}] ${r.title}\n\nScene & Motion Formula:\n${r.snippet}\n\nExecution Specs: Smooth cinematic camera movement, consistent subject geometry, controlled commercial studio lighting, 16:9 or 9:16 framing. Customize [product_name] and [brand_mood] in Visual Studio.`
            : `[Visual Formula · ${spec.model}] ${r.title}\n\nCreative Direction:\n${r.snippet}\n\nExecution Specs: Tactile studio PBR materials, crisp typography & brand color locking, 2K native studio quality. Customize [product_name] and [accent_hex] in Visual Studio.`;

        const contentHash = hashPrompt(`${r.link}:${r.title}`);
        const slug = slugify(r.title, contentHash);
        const analyzed = analyzeAndBuildReport(r.title, promptSeed, r.snippet, spec.model);

        const inserted = await db
          .insert(v3KbPlaybook)
          .values({
            id: `pb_${crypto.randomBytes(6).toString('hex')}`,
            slug,
            contentHash,
            title: r.title.slice(0, 120),
            titleZh: r.title.slice(0, 120),
            summary: r.snippet.slice(0, 240),
            vertical: analyzed.vertical,
            mediaType: spec.mediaType,
            modelFamily: spec.model,
            difficulty: analyzed.difficulty,
            qualityScore: Math.max(86, analyzed.qualityScore),
            promptTemplate: promptSeed,
            variablesJson: analyzed.variables,
            reportJson: analyzed.report,
            techniquesJson: Array.from(
              new Set([
                ...analyzed.techniques,
                spec.mediaType === 'video' ? 'video-choreography' : 'web-trend-verified',
              ]),
            ),
            previewImageUrl: '',
            referenceImageUrl: '',
            sourceRepo: src.repo,
            sourceAuthor: (() => {
              try {
                return new URL(r.link).hostname.replace(/^www\./, '');
              } catch {
                return 'serper-web';
              }
            })(),
            sourceUrl: r.link,
            aspectRatio: analyzed.aspectRatio,
            status: 'published',
          })
          .onConflictDoNothing()
          .returning({ id: v3KbPlaybook.id });

        if (inserted.length > 0) {
          playbooksAdded++;
          addedHere++;
        }
      }

      await db
        .update(v3KbSource)
        .set({
          lastSyncedAt: new Date(),
          collectedCount: src.collectedCount + addedHere,
          updatedAt: new Date(),
        })
        .where(eq(v3KbSource.id, src.id));

      log(`Serper published +${addedHere} live ${spec.mediaType} playbooks from ${src.displayName}`);
    }

    log(
      `Harvest complete: scanned ${reposScanned} sources, parsed ${promptsFound}, published +${playbooksAdded} playbooks.`,
    );
    invalidateSwrPrefix('kb:');
    invalidateSwrPrefix('admin:');

    await db
      .update(v3KbHarvestRun)
      .set({
        status: 'completed',
        reposScanned,
        promptsFound,
        playbooksAdded,
        logsJson: logs,
        finishedAt: new Date(),
      })
      .where(eq(v3KbHarvestRun.id, runId));

    return { runId, reposScanned, promptsFound, playbooksAdded, logs };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown harvest error';
    log(`Error: ${msg}`);
    await db
      .update(v3KbHarvestRun)
      .set({
        status: 'failed',
        logsJson: logs,
        finishedAt: new Date(),
      })
      .where(eq(v3KbHarvestRun.id, runId));
    throw err;
  }
}
