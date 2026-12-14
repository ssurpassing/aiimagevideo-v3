import { refreshResearch } from '@/lib/ops/research';
import crypto from 'crypto';
import { after } from 'next/server';
import { runAutoCovers } from '@/lib/kb/auto-covers';
import { getDb } from '@/lib/db';
import { v3KbHarvestRun } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { record } from '@/lib/ops/events';
import { checkAdminAccess } from '@/lib/auth/admin-guard';
import { runPlaybookHarvest } from '@/lib/kb/harvester';

export const maxDuration = 600;

function queueResearch() {
  after(async () => {
    try { await refreshResearch(); }
    catch { await record('research', 'failed'); }
  });
}

function queueCovers(runId: string) {
  after(async () => {
    try {
      const stats = await runAutoCovers();
      await getDb()
        .update(v3KbHarvestRun)
        .set({ imagesGenerated: stats.completed })
        .where(eq(v3KbHarvestRun.id, runId));
      await record('kb_batch', runId, null, stats);
    } catch {
      await record('kb_batch', runId, null, { error: true });
    }
  });
}

function isAuthorizedCron(req: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return false;
  const authHeader = req.headers.get('authorization') || '';
  const expected = `Bearer ${cronSecret}`;
  const a = crypto.createHash('sha256').update(authHeader).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) {
    const access = await checkAdminAccess(req);
    if (!access.allowed) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }
  queueResearch();
  const result = await runPlaybookHarvest({ triggerType: 'vercel_cron', maxAdd: 24 });
  queueCovers(result.runId);
  return Response.json(result);
}

export async function POST(req: Request) {
  if (!isAuthorizedCron(req)) {
    const access = await checkAdminAccess(req);
    if (!access.allowed) {
      return Response.json({ error: 'Admin access required' }, { status: 401 });
    }
  }
  const body = (await req.json().catch(() => ({}))) as { maxAdd?: number; researchOnly?: boolean };
  if (body.researchOnly === true) {
    const result = await refreshResearch();
    return Response.json(result ? { review: result.review, tracked: result.tracked, failed: result.failed, imported: result.imported, drafts: result.drafts.length, ideas: result.ideas.length } : { busy: true });
  }
  queueResearch();
  const result = await runPlaybookHarvest({
    triggerType: 'manual_admin',
    maxAdd: Math.min(50, Math.max(1, Number(body.maxAdd) || 24)),
  });
  queueCovers(result.runId);
  return Response.json(result);
}
