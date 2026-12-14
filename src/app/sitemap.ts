import { publishedGuides } from '@/lib/ops/published';
import guides from '@/lib/seo/guide-paths.json';
import type { MetadataRoute } from 'next';
import { desc, eq } from 'drizzle-orm';
import { getAppBaseUrl, getDb } from '@/lib/db';
import { v3KbPlaybook } from '@/lib/db/schema';
import { MODEL_CATALOG } from '@/lib/ai/model-catalog';
import { USE_CASE_CATALOG, getModelSlug } from '@/lib/seo/catalog';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getAppBaseUrl();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${base}/playbooks`, lastModified: now, changeFrequency: 'daily', priority: 0.95 },
    { url: `${base}/models`, lastModified: now, changeFrequency: 'weekly', priority: 0.95 },
    { url: `${base}/use-cases`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${base}/pricing`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
  ];

  // All live flagship AI Image & Video Model SEO pages
  for (const m of MODEL_CATALOG) {
    entries.push({
      url: `${base}/models/${getModelSlug(m.id)}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: m.featured ? 0.9 : 0.85,
    });
  }

  // All commercial vertical Use-Case SEO pages
  for (const uc of [...USE_CASE_CATALOG, ...await publishedGuides()]) {
    entries.push({
      url: `${base}/use-cases/${uc.slug}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.88,
    });
  }

  // Daily auto-harvested pSEO Playbook pages
  try {
    const db = getDb();
    const playbooks = await db
      .select({
        slug: v3KbPlaybook.slug,
        updatedAt: v3KbPlaybook.updatedAt,
      })
      .from(v3KbPlaybook)
      .where(eq(v3KbPlaybook.status, 'published'))
      .orderBy(desc(v3KbPlaybook.qualityScore))
      .limit(2000);

    for (const pb of playbooks) {
      entries.push({
        url: `${base}/playbooks/${pb.slug}`,
        lastModified: pb.updatedAt || now,
        changeFrequency: 'weekly',
        priority: 0.85,
      });
    }
  } catch (err) {
    console.warn('[sitemap] Playbook query skipped:', err);
  }

  for (const path of guides) entries.push({ url: base + path, changeFrequency: 'yearly' });
  return entries;
}
