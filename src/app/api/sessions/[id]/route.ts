import { isExpired } from '@/lib/storage/retention';
import { and, asc, eq, sql } from 'drizzle-orm';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { aiTask, v3CreativeMessage, v3CreativeSession } from '@/lib/db/schema';
import { pollMediaTask } from '@/lib/ai/media-engine';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const db = getDb();
  const sessRows = await db
    .select()
    .from(v3CreativeSession)
    .where(and(eq(v3CreativeSession.id, id), eq(v3CreativeSession.userId, user.id)))
    .limit(1);

  const sess = sessRows[0];
  if (!sess) return Response.json({ error: 'Session not found' }, { status: 404 });

  const [msgs, userTasks] = await Promise.all([
    db
      .select()
      .from(v3CreativeMessage)
      .where(eq(v3CreativeMessage.sessionId, id))
      .orderBy(asc(v3CreativeMessage.createdAt))
      .limit(200),
    db
      .select()
      .from(aiTask)
      .where(
        and(
          eq(aiTask.userId, user.id),
          sql`(case when left(btrim(coalesce(${aiTask.options}, '')), 1) = '{' then ${aiTask.options}::jsonb->>'sessionId' else null end) = ${id}`
        )
      )
      .orderBy(asc(aiTask.createdAt))
      .limit(120),
  ]);

  const sessionTasks = userTasks.filter((t) => {
    const opts = safeJsonParse<Record<string, unknown>>(t.options, {});
    return opts.sessionId === id && !isExpired(safeJsonParse<{ expiresAt?: string }>(t.taskResult, {}));
  });

  // Gently advance any in-flight tasks for this board so returning users get instant fresh state
  const activeTasks = sessionTasks
    .filter((t) => t.status === 'pending' || t.status === 'processing')
    .slice(-4);
  const polledMap = new Map<string, Awaited<ReturnType<typeof pollMediaTask>>>();
  if (activeTasks.length > 0) {
    await Promise.all(
      activeTasks.map(async (t) => {
        try {
          const res = await pollMediaTask(t.id, id);
          if (res) polledMap.set(t.id, res);
        } catch {
          // keep current DB status on transient upstream failure
        }
      })
    );
  }

  const tasks = sessionTasks.map((t) => {
    const opts = safeJsonParse<Record<string, unknown>>(t.options, {});
    const parsedRes = safeJsonParse<{ mediaUrls?: string[]; imageUrls?: string[] }>(
      t.taskResult,
      {}
    );
    const polled = polledMap.get(t.id);
    const status = polled?.status || t.status;
    const urls =
      polled?.mediaUrls ||
      polled?.imageUrls ||
      parsedRes.mediaUrls ||
      parsedRes.imageUrls ||
      [];

    return {
      id: t.id,
      status,
      cardId: typeof opts.cardId === 'string' ? opts.cardId : 'dir-a',
      mediaType: t.mediaType === 'video' ? 'video' : 'image',
      model: t.model,
      aspectRatio: typeof opts.aspectRatio === 'string' ? opts.aspectRatio : undefined,
      title: typeof opts.title === 'string' ? opts.title : undefined,
      resolution: typeof opts.resolution === 'string' ? opts.resolution : undefined,
      durationSec: typeof opts.durationSec === 'number' ? opts.durationSec : undefined,
      prompt: t.prompt,
      costCredits: t.costCredits,
      mediaUrl: urls[0] || null,
      errorMessage: polled?.errorMessage || t.errorMessage || null,
      createdAt: t.createdAt.toISOString(),
    };
  });

  return Response.json({
    session: {
      ...sess,
      generatedAssetsJson: sess.generatedAssetsJson.filter(asset => !isExpired(asset)),
    },
    messages: msgs.map((m) => ({
      id: m.id,
      role: m.role,
      parts: Array.isArray(m.partsJson) ? m.partsJson.filter((p) => (p as {type?:string} | null)?.type !== 'data-director-review') : [],
    })),
    tasks,
  });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const db = getDb();
  await db
    .delete(v3CreativeSession)
    .where(and(eq(v3CreativeSession.id, id), eq(v3CreativeSession.userId, user.id)));

  return Response.json({ deleted: true });
}
