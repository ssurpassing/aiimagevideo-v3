import { eq } from 'drizzle-orm';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { aiTask } from '@/lib/db/schema';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = (await req.json()) as { favorite?: boolean };
    const db = getDb();
    const rows = await db
      .select({
        id: aiTask.id,
        userId: aiTask.userId,
        options: aiTask.options,
      })
      .from(aiTask)
      .where(eq(aiTask.id, id))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return Response.json({ error: 'Asset not found' }, { status: 404 });
    }
    if (row.userId !== user.id && !user.isAdmin) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    let opts: Record<string, unknown> = {};
    if (row.options) {
      try {
        opts = JSON.parse(row.options) as Record<string, unknown>;
      } catch {
        opts = {};
      }
    }

    const nextFavorite =
      typeof body.favorite === 'boolean' ? body.favorite : !Boolean(opts.favorite);
    opts.favorite = nextFavorite;

    await db
      .update(aiTask)
      .set({
        options: JSON.stringify(opts),
        updatedAt: new Date(),
      })
      .where(eq(aiTask.id, id));

    return Response.json({ id, favorite: nextFavorite });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to update asset';
    return Response.json({ error: msg }, { status: 500 });
  }
}
