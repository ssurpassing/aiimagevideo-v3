import { and, count, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { getSwrCached } from '@/lib/cache/server-cache';
import { getDb } from '@/lib/db';
import { v3KbPlaybook } from '@/lib/db/schema';

export const VERTICALS = [
  { id: 'all', label: 'All Verticals', labelZh: '全部垂类' },
  { id: 'product-photo', label: 'Product photography', labelZh: '商品摄影' },
  { id: 'commercial-ad', label: 'Video ads', labelZh: '商业广告' },
  { id: 'packaging', label: 'Packaging', labelZh: '品牌包装' },
  { id: 'material-background', label: 'Materials & backgrounds', labelZh: '材质背景' },
  { id: 'ecommerce', label: 'E-commerce Hero', labelZh: '电商主图' },
  { id: 'social-media', label: 'Social & Bento', labelZh: '社媒信息图' },
  { id: 'brand-poster', label: 'Brand Posters', labelZh: '品牌海报' },
  { id: '3d-product', label: '3D & Studio Product', labelZh: '3D 与静物' },
  { id: 'portrait-photo', label: 'Editorial Portrait', labelZh: '质感人像' },
  { id: 'transparent-asset', label: 'Cutout & Layers', labelZh: '透明切图' },
  { id: 'creative-art', label: 'Concept Visuals', labelZh: '创意视觉' },
] as const;

export async function countPublishedPlaybooks(): Promise<number> {
  return getSwrCached(
    'kb:count:published',
    { ttlMs: 120_000, staleMs: 600_000 },
    async () => {
      const db = getDb();
      const res = await db
        .select({ total: count() })
        .from(v3KbPlaybook)
        .where(eq(v3KbPlaybook.status, 'published'));
      return Number(res[0]?.total || 0);
    }
  );
}

export async function listPublishedPlaybooks(params?: {
  q?: string;
  vertical?: string;
  mediaType?: 'all' | 'image' | 'video';
  limit?: number;
}) {
  const limit = Math.min(80, Math.max(1, params?.limit || 36));
  const qClean = (params?.q || '').trim().toLowerCase().slice(0, 120);
  const vertical = params?.vertical || 'all';
  const mediaType = params?.mediaType || 'all';

  const runQuery = async () => {
    const db = getDb();
    const conditions = [eq(v3KbPlaybook.status, 'published')];

    if (vertical !== 'all') {
      conditions.push(eq(v3KbPlaybook.vertical, vertical));
    }
    if (mediaType !== 'all') {
      conditions.push(eq(v3KbPlaybook.mediaType, mediaType));
    }

    if (qClean) {
      const like = `%${qClean}%`;
      conditions.push(
        or(
          ilike(v3KbPlaybook.title, like),
          ilike(v3KbPlaybook.titleZh, like),
          ilike(v3KbPlaybook.summary, like),
          ilike(v3KbPlaybook.promptTemplate, like)
        )!
      );
    }

    return db
      .select()
      .from(v3KbPlaybook)
      .where(and(...conditions))
      .orderBy(
        sql`(${v3KbPlaybook.previewImageUrl} <> '' or ${v3KbPlaybook.referenceImageUrl} <> '') desc`,
        sql`row_number() over (partition by ${v3KbPlaybook.sourceRepo} order by
          (${v3KbPlaybook.previewImageUrl} <> '' or ${v3KbPlaybook.referenceImageUrl} <> '') desc,
          ${v3KbPlaybook.publishedAt} desc, ${v3KbPlaybook.qualityScore} desc, ${v3KbPlaybook.id})`,
        sql`CASE WHEN ${v3KbPlaybook.previewImageUrl} <> '' THEN 1 ELSE 0 END DESC`,
        desc(v3KbPlaybook.qualityScore),
        desc(v3KbPlaybook.publishedAt)
      )
      .limit(limit);
  };

  // Skip SWR cache for arbitrary free-text queries to prevent unbounded cache cardinality
  if (qClean) {
    return runQuery();
  }

  const cacheKey = `kb:list:${mediaType}:${vertical}:${limit}`;
  return getSwrCached(cacheKey, { ttlMs: 120_000, staleMs: 600_000 }, runQuery);
}

export async function getPlaybookBySlug(slug: string) {
  const cleanSlug = slug.trim();
  if (!cleanSlug || cleanSlug.length > 180) return null;
  return getSwrCached(
    `kb:slug:${cleanSlug}`,
    { ttlMs: 120_000, staleMs: 600_000, skipCacheIf: (val) => val === null },
    async () => {
      const db = getDb();
      const rows = await db
        .select()
        .from(v3KbPlaybook)
        .where(and(eq(v3KbPlaybook.slug, cleanSlug), eq(v3KbPlaybook.status, 'published')))
        .limit(1);
      return rows[0] || null;
    }
  );
}

/**
 * RAG retriever invoked by the Chatbox Creative Advisor Agent.
 */
export async function searchPlaybooksForRag(params: {
  query: string;
  vertical?: string;
  mediaType?: 'all' | 'image' | 'video';
  limit?: number;
}) {
  const db = getDb();
  const limit = Math.min(8, Math.max(1, params.limit || 4));
  const cleanQuery = params.query.trim();

  // Extract meaningful search terms for robust English + Chinese matching
  const tokens = cleanQuery
    .toLowerCase()
    .split(/[\s,，。；;、/]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .slice(0, 6);

  const conditions = [eq(v3KbPlaybook.status, 'published')];
  if (params.vertical && params.vertical !== 'all') {
    conditions.push(eq(v3KbPlaybook.vertical, params.vertical));
  }
  if (params.mediaType && params.mediaType !== 'all') {
    conditions.push(eq(v3KbPlaybook.mediaType, params.mediaType));
  }

  const baseConditions = [...conditions];
  if (tokens.length > 0) {
    const tokenMatchers = tokens.map((tok) => {
      const like = `%${tok}%`;
      return or(
        ilike(v3KbPlaybook.title, like),
        ilike(v3KbPlaybook.titleZh, like),
        ilike(v3KbPlaybook.summary, like),
        ilike(v3KbPlaybook.vertical, like),
        ilike(v3KbPlaybook.promptTemplate, like)
      )!;
    });
    conditions.push(or(...tokenMatchers)!);
  }

  const sourceRank = sql`row_number() over (partition by ${v3KbPlaybook.sourceRepo}
    order by ${v3KbPlaybook.qualityScore} desc, ${v3KbPlaybook.publishedAt} desc, ${v3KbPlaybook.id})`;
  let rows = await db
    .select()
    .from(v3KbPlaybook)
    .where(and(...conditions))
    .orderBy(
      sourceRank,
      desc(v3KbPlaybook.qualityScore)
    )
    .limit(limit);

  // Graceful fallback to top flagship playbooks if query is very niche
  if (rows.length === 0) {
    rows = await db
      .select()
      .from(v3KbPlaybook)
      .where(and(...baseConditions))
      .orderBy(
        sourceRank,
        desc(v3KbPlaybook.qualityScore)
      )
      .limit(limit);
  }

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    titleZh: r.titleZh,
    vertical: r.vertical,
    mediaType: r.mediaType,
    modelFamily: r.modelFamily,
    summary: r.summary,
    qualityScore: r.qualityScore,
    aspectRatio: r.aspectRatio,
    previewImageUrl: r.previewImageUrl || r.referenceImageUrl,
    techniques: r.techniquesJson,
    variables: r.variablesJson,
    report: r.reportJson,
    promptTemplate: r.promptTemplate,
  }));
}
