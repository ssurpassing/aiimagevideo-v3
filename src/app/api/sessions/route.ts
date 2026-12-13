import { desc, eq } from 'drizzle-orm';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { v3CreativeSession } from '@/lib/db/schema';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ sessions: [] });
  }
  const db = getDb();
  const rows = await db
    .select({
      id: v3CreativeSession.id,
      title: v3CreativeSession.title,
      vertical: v3CreativeSession.vertical,
      playbookSlug: v3CreativeSession.playbookSlug,
      updatedAt: v3CreativeSession.updatedAt,
      createdAt: v3CreativeSession.createdAt,
    })
    .from(v3CreativeSession)
    .where(eq(v3CreativeSession.userId, user.id))
    .orderBy(desc(v3CreativeSession.updatedAt))
    .limit(30);

  return Response.json({ sessions: rows });
}
