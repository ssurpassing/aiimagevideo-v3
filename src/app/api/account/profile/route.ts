import { eq } from 'drizzle-orm';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { user as userTable } from '@/lib/db/schema';

export async function PATCH(req: Request) {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { name?: string };
  const cleanName = (body.name || '').trim();
  if (!cleanName || cleanName.length > 60) {
    return Response.json(
      { error: 'Display name must be between 1 and 60 characters.' },
      { status: 400 }
    );
  }

  const db = getDb();
  await db
    .update(userTable)
    .set({ name: cleanName, updatedAt: new Date() })
    .where(eq(userTable.id, sessionUser.id));

  return Response.json({ ok: true, name: cleanName });
}
