import { isExpired } from '@/lib/storage/retention';
import { desc, eq } from 'drizzle-orm';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { aiTask } from '@/lib/db/schema';
import { pollMediaTask } from '@/lib/ai/media-engine';
import { getModelDefinition } from '@/lib/ai/model-catalog';

export const dynamic = 'force-dynamic';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(aiTask)
      .where(eq(aiTask.userId, user.id))
      .orderBy(desc(aiTask.createdAt))
      .limit(20);

    // Advance up to 5 active tasks in parallel so background renders settle even outside /studio
    const activeRows = rows
      .filter((r) => r.status === 'pending' || r.status === 'processing')
      .slice(0, 5);

    const polledMap = new Map<
      string,
      Awaited<ReturnType<typeof pollMediaTask>>
    >();
    if (activeRows.length > 0) {
      await Promise.all(
        activeRows.map(async (r) => {
          try {
            const opts = safeJsonParse<Record<string, unknown>>(r.options, {});
            const sid =
              typeof opts.sessionId === 'string' ? opts.sessionId : undefined;
            const res = await pollMediaTask(r.id, sid);
            if (res) polledMap.set(r.id, res);
          } catch {
            // keep existing DB status on transient poll failure
          }
        })
      );
    }

    const tasks = rows.map((r) => {
      const opts = safeJsonParse<Record<string, unknown>>(r.options, {});
      const parsedRes = safeJsonParse<{
        expiresAt?: string;
        mediaUrls?: string[];
        imageUrls?: string[];
      }>(r.taskResult, {});
      const polled = polledMap.get(r.id);

      const status = polled?.status || r.status;
      const mediaUrls =
        polled?.mediaUrls ||
        polled?.imageUrls ||
        parsedRes.mediaUrls ||
        parsedRes.imageUrls ||
        [];
      const isStitch = r.model === 'ffmpeg-stitch';
      const def = getModelDefinition(r.model);

      return {
        id: r.id,
        status,
        mediaType: r.mediaType === 'video' ? 'video' : 'image',
        model: r.model,
        modelName: isStitch ? 'FFmpeg Stitch' : def.name,
        prompt: r.prompt,
        title:
          (typeof opts.title === 'string' && opts.title.trim()) ||
          r.prompt.slice(0, 48),
        aspectRatio:
          typeof opts.aspectRatio === 'string'
            ? opts.aspectRatio
            : def.defaultAspectRatio,
        resolution:
          typeof opts.resolution === 'string'
            ? opts.resolution
            : def.defaultResolution,
        durationSec:
          typeof opts.durationSec === 'number' ? opts.durationSec : undefined,
        sessionId:
          typeof opts.sessionId === 'string' ? opts.sessionId : undefined,
        cardId: typeof opts.cardId === 'string' ? opts.cardId : undefined,
        costCredits: r.costCredits,
        mediaUrl: isExpired(parsedRes) ? null : mediaUrls[0] || null,
        errorMessage: polled?.errorMessage || r.errorMessage || null,
        createdAt: r.createdAt.toISOString(),
        completedAt: r.completedAt ? r.completedAt.toISOString() : null,
      };
    });

    const activeCount = tasks.filter(
      (t) => t.status === 'pending' || t.status === 'processing'
    ).length;

    return Response.json({ tasks, activeCount });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to list tasks';
    return Response.json({ error: msg }, { status: 500 });
  }
}
