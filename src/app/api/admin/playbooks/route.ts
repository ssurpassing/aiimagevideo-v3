import { record } from '@/lib/ops/events';
import crypto from 'crypto';
import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { checkAdminAccess } from '@/lib/auth/admin-guard';
import { getSwrCached, invalidateSwrPrefix } from '@/lib/cache/server-cache';
import { getDb } from '@/lib/db';
import { v3KbPlaybook, type PlaybookReport } from '@/lib/db/schema';

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);
  return base || `playbook-${crypto.randomBytes(3).toString('hex')}`;
}

export async function GET(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  const url = new URL(req.url);
  const q = (url.searchParams.get('q') || '').trim();
  const status = (url.searchParams.get('status') || 'all').trim();
  const vertical = (url.searchParams.get('vertical') || 'all').trim();
  const forceFresh = url.searchParams.get('fresh') === '1';

  const rows = await getSwrCached(
    `admin:playbooks:${status}:${vertical}:${q.toLowerCase()}`,
    { ttlMs: 30_000, staleMs: 120_000, forceFresh },
    async () => {
      const conditions = [];
      if (status !== 'all') conditions.push(eq(v3KbPlaybook.status, status));
      if (vertical !== 'all') conditions.push(eq(v3KbPlaybook.vertical, vertical));
      if (q) {
        conditions.push(
          or(
            ilike(v3KbPlaybook.title, `%${q}%`),
            ilike(v3KbPlaybook.titleZh, `%${q}%`),
            ilike(v3KbPlaybook.slug, `%${q}%`),
            ilike(v3KbPlaybook.summary, `%${q}%`)
          )
        );
      }

      const db = getDb();
      return db
        .select()
        .from(v3KbPlaybook)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(v3KbPlaybook.qualityScore), desc(v3KbPlaybook.updatedAt))
        .limit(120);
    }
  );

  return Response.json({ playbooks: rows, total: rows.length });
}

export async function POST(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  const body = (await req.json()) as {
    title: string;
    titleZh?: string;
    summary?: string;
    vertical?: string;
    modelFamily?: string;
    aspectRatio?: string;
    qualityScore?: number;
    previewImageUrl?: string;
    promptTemplate: string;
    techniques?: string[];
    status?: 'published' | 'draft' | 'archived';
  };

  if (!body.title?.trim() || !body.promptTemplate?.trim()) {
    return Response.json(
      { error: 'Title and promptTemplate are required' },
      { status: 400 }
    );
  }

  const db = getDb();
  const id = `pb_${crypto.randomBytes(6).toString('hex')}`;
  const slug = `${slugify(body.title)}-${crypto.randomBytes(2).toString('hex')}`;
  const contentHash = crypto
    .createHash('sha256')
    .update(`${body.title}:${body.promptTemplate}:${Date.now()}`)
    .digest('hex')
    .slice(0, 32);

  const defaultReport: PlaybookReport = {
    whyItWorks:
      body.summary?.trim() ||
      'Curated studio visual direction engineered for crisp composition, authentic materials, and commercial clarity.',
    targetAudience: 'E-commerce brands, founders, and creative marketers',
    requiredInputs: [
      'Product or subject photo (optional for identity locking)',
      '1–2 brand HEX color codes & core copy headline',
    ],
    visualFormula: {
      subject: body.title.trim(),
      composition: 'Balanced commercial framing with clean visual hierarchy',
      lighting: 'Controlled directional studio lighting with soft fill',
      palette: 'Brand-locked high-contrast editorial tones',
    },
    nb3Techniques: body.techniques?.length ? body.techniques : ['Studio Lighting', '2K Native'],
    pitfalls: [
      'Avoid vague buzzwords like "8K masterpiece" — keep concrete optical and material terms.',
      'Use 2K resolution whenever typography or product labels appear.',
    ],
    stepByStepGuide: [
      'Open this playbook in Visual Studio Board.',
      'Upload a reference photo if locking product geometry.',
      'Adapt headline/HEX tokens and render at 2K.',
    ],
    recommendedAspectRatio: body.aspectRatio || '4:5',
    recommendedResolution: '2K',
  };

  const now = new Date();
  await db.insert(v3KbPlaybook).values({
    id,
    slug,
    contentHash,
    title: body.title.trim(),
    titleZh: body.titleZh?.trim() || body.title.trim(),
    summary: body.summary?.trim() || body.title.trim(),
    vertical: body.vertical || 'ecommerce',
    modelFamily: body.modelFamily || 'nano-banana-2-1',
    qualityScore: Math.min(100, Math.max(1, Number(body.qualityScore || 92))),
    promptTemplate: body.promptTemplate.trim(),
    previewImageUrl: body.previewImageUrl?.trim() || '',
    aspectRatio: body.aspectRatio || '4:5',
    techniquesJson: body.techniques?.length ? body.techniques : ['Curated'],
    reportJson: defaultReport,
    sourceRepo: 'admin/curated',
    sourceAuthor: access.user?.name || 'Admin',
    status: body.status || 'published',
    publishedAt: now,
    createdAt: now,
    updatedAt: now,
  });

  invalidateSwrPrefix('kb:');
  invalidateSwrPrefix('admin:');
  await record('audit', 'playbooks:' + req.method, access.user?.id, {target: id});
  return Response.json({ ok: true, id, slug });
}

export async function PATCH(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  const body = (await req.json()) as {
    id: string;
    title?: string;
    titleZh?: string;
    summary?: string;
    vertical?: string;
    modelFamily?: string;
    aspectRatio?: string;
    qualityScore?: number;
    previewImageUrl?: string;
    promptTemplate?: string;
    status?: 'published' | 'draft' | 'archived';
    techniquesJson?: string[];
  };

  if (!body.id) {
    return Response.json({ error: 'Playbook id is required' }, { status: 400 });
  }

  const updateSet: Record<string, unknown> = { updatedAt: new Date() };
  if (body.title !== undefined) updateSet.title = body.title.trim();
  if (body.titleZh !== undefined) updateSet.titleZh = body.titleZh.trim();
  if (body.summary !== undefined) updateSet.summary = body.summary.trim();
  if (body.vertical !== undefined) updateSet.vertical = body.vertical;
  if (body.modelFamily !== undefined) updateSet.modelFamily = body.modelFamily;
  if (body.aspectRatio !== undefined) updateSet.aspectRatio = body.aspectRatio;
  if (body.qualityScore !== undefined) {
    updateSet.qualityScore = Math.min(100, Math.max(0, Number(body.qualityScore)));
  }
  if (body.previewImageUrl !== undefined) {
    updateSet.previewImageUrl = body.previewImageUrl.trim();
  }
  if (body.promptTemplate !== undefined) {
    updateSet.promptTemplate = body.promptTemplate.trim();
  }
  if (body.status !== undefined) updateSet.status = body.status;
  if (Array.isArray(body.techniquesJson)) {
    updateSet.techniquesJson = body.techniquesJson;
  }

  const db = getDb();
  await db
    .update(v3KbPlaybook)
    .set(updateSet)
    .where(eq(v3KbPlaybook.id, body.id));

  invalidateSwrPrefix('kb:');
  invalidateSwrPrefix('admin:');
  await record('audit', 'playbooks:' + req.method, access.user?.id, {target: body.id});
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  if (!id) {
    return Response.json({ error: 'Playbook id query param required' }, { status: 400 });
  }

  const db = getDb();
  await db.delete(v3KbPlaybook).where(eq(v3KbPlaybook.id, id));
  invalidateSwrPrefix('kb:');
  invalidateSwrPrefix('admin:');
  await record('audit', 'playbooks:' + req.method, access.user?.id, {target: id});
  return Response.json({ ok: true });
}
