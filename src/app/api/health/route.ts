import { sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
export const dynamic = 'force-dynamic';
export async function GET() {
  const ok = await getDb()
    .execute(sql`select 1`)
    .then(
      () => true,
      () => false,
    );
  return Response.json({ ok }, { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
