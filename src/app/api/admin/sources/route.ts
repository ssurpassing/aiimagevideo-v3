import {coverQuotaSQL,dailyCoverLimit} from '@/lib/kb/auto-covers';
import {ensureOps} from '@/lib/ops/events';
import { record } from '@/lib/ops/events';
import crypto from 'crypto';
import { desc, eq } from 'drizzle-orm';
import { checkAdminAccess } from '@/lib/auth/admin-guard';
import { getDb } from '@/lib/db';
import { v3KbHarvestRun, v3KbPlaybook, v3KbSource } from '@/lib/db/schema';

export async function GET(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }
  const db = getDb();
  await ensureOps();
  const [usage]=await db.execute(coverQuotaSQL);
  const [sources, runs, playbooks] = await Promise.all([
    db.select().from(v3KbSource).orderBy(desc(v3KbSource.stars)),
    db.select().from(v3KbHarvestRun).orderBy(desc(v3KbHarvestRun.startedAt)).limit(12),
    db.select({ id: v3KbPlaybook.id }).from(v3KbPlaybook),
  ]);
  return Response.json({ sources, runs, coverUsage:{used:usage.used,limit:dailyCoverLimit},totalPlaybooks: playbooks.length });
}

export async function POST(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }
  let body: {
    repo?: string;
    branch?: string;
    filePath?: string;
    displayName?: string;
    mediaType?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const cleanRepo = String(body.repo || '')
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = cleanRepo.split('/');
  if (parts.length !== 2) {
    return Response.json({ error: 'Enter a valid GitHub owner/repo' }, { status: 400 });
  }
  const normalized = `${parts[0]}/${parts[1]}`;
  if (!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(normalized) || normalized.includes('..')) {
    return Response.json({ error: 'Invalid GitHub owner/repo format' }, { status: 400 });
  }
  const branch = (body.branch || 'main').trim();
  const filePath = (body.filePath || 'README.md').trim();
  if (!/^[a-zA-Z0-9._/-]{1,120}$/.test(branch) || branch.includes('..') || branch.startsWith('/')) {
    return Response.json({ error: 'Invalid branch name' }, { status: 400 });
  }
  if (!/^[a-zA-Z0-9._/-]{1,200}$/.test(filePath) || filePath.includes('..') || filePath.startsWith('/')) {
    return Response.json({ error: 'Invalid filePath' }, { status: 400 });
  }
  const db = getDb();
  const id = `src_${crypto.randomBytes(4).toString('hex')}`;

  await db
    .insert(v3KbSource)
    .values({
      id,
      repo: normalized,
      mediaType: body.mediaType === 'video' ? 'video' : 'image',
      branch,
      filePath,
      displayName: (body.displayName || normalized).trim().slice(0, 120),
      enabled: true,
    })
    .onConflictDoNothing();

  await record('audit', 'sources:' + req.method, access.user?.id, {target: id});
  return Response.json({ ok: true, id });
}

export async function PATCH(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }
  let body: { id?: string; enabled?: boolean };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  if (!body.id) return Response.json({ error: 'id required' }, { status: 400 });
  const db = getDb();
  await db
    .update(v3KbSource)
    .set({ enabled: Boolean(body.enabled), updatedAt: new Date() })
    .where(eq(v3KbSource.id, body.id));
  await record('audit', 'sources:' + req.method, access.user?.id, {target: body.id});
  return Response.json({ ok: true });
}
