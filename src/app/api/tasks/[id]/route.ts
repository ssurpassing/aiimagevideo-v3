import { eq } from 'drizzle-orm';
import { getCurrentUser } from '@/lib/auth';
import { pollMediaTask } from '@/lib/ai/media-engine';
import { getDb } from '@/lib/db';
import { aiTask } from '@/lib/db/schema';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const db = getDb();
    const ownerCheck = await db
      .select({ userId: aiTask.userId })
      .from(aiTask)
      .where(eq(aiTask.id, id))
      .limit(1);

    if (!ownerCheck[0]) {
      return Response.json({ error: 'Task not found' }, { status: 404 });
    }
    if (ownerCheck[0].userId !== user.id && !user.isAdmin) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const url = new URL(req.url);
    const sessionId = url.searchParams.get('sessionId') || undefined;
    const result = await pollMediaTask(id, sessionId);
    if (!result) {
      return Response.json({ error: 'Task not found' }, { status: 404 });
    }

    return Response.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to poll task';
    return Response.json({ error: msg }, { status: 500 });
  }
}
