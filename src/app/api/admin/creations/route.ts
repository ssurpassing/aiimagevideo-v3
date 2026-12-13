import { checkAdminAccess } from '@/lib/auth/admin-guard';
import { getDb, getRuntimeConfigs } from '@/lib/db';
import { ensureOps, eventSQL } from '@/lib/ops/events';
import {
  filters,
  target,
  creationDetail,
  creationList,
  presentCreation,
  pageSize,
} from '@/lib/ops/creations';

export async function POST(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) return new Response(null, { status: 401 });
  const body = await req.json().catch(() => null);
  const headers = { 'Cache-Control': 'private, no-store' };
  const db = getDb();
  if (body?.detail) {
    const input = target.safeParse(body.detail);
    if (!input.success) return new Response(null, { status: 400 });
    const [row] = await db.execute(creationDetail(input.data));
    if (!row) return new Response(null, { status: 404 });
    await ensureOps();
    await db.execute(
      eventSQL('audit', 'viewCreation', access.user?.id, { target: input.data.id, value: row.uid }),
    );
    return Response.json(presentCreation(row, (await getRuntimeConfigs()).r2_domain || ''), { headers });
  }
  const input = filters.safeParse(body);
  if (!input.success) return new Response(null, { status: 400 });
  const records = await db.execute(creationList(input.data));
  return Response.json(
    { list: records.slice(0, pageSize), more: records.length > pageSize },
    { headers },
  );
}
