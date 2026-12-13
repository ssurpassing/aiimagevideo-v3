import { checkAdminAccess } from '@/lib/auth/admin-guard';
import { runPlaybookHarvest } from '@/lib/kb/harvester';

export const maxDuration = 60;

function isAuthorizedCron(req: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return false;
  const authHeader = req.headers.get('authorization') || '';
  return authHeader === `Bearer ${cronSecret}`;
}

export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) {
    const access = await checkAdminAccess(req);
    if (!access.allowed) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }
  const result = await runPlaybookHarvest({ triggerType: 'vercel_cron', maxAdd: 24 });
  return Response.json(result);
}

export async function POST(req: Request) {
  if (!isAuthorizedCron(req)) {
    const access = await checkAdminAccess(req);
    if (!access.allowed) {
      return Response.json({ error: 'Admin access required' }, { status: 401 });
    }
  }
  const body = (await req.json().catch(() => ({}))) as { maxAdd?: number };
  const result = await runPlaybookHarvest({
    triggerType: 'manual_admin',
    maxAdd: Math.min(50, Math.max(1, Number(body.maxAdd) || 24)),
  });
  return Response.json(result);
}
