import { isExpired } from '@/lib/storage/retention';
import { desc, eq } from 'drizzle-orm';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { aiTask } from '@/lib/db/schema';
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
      .limit(150);

    const assets: Array<{
      id: string;
      mediaType: 'image' | 'video';
      mediaUrl: string;
      model: string;
      modelName: string;
      prompt: string;
      title: string;
      aspectRatio: string;
      resolution: string;
      durationSec?: number;
      costCredits: number;
      sessionId?: string;
      favorite: boolean;
      expiresAt?: string;
      createdAt: string;
    }> = [];

    const refMap = new Map<
      string,
      { url: string; createdAt: string; sessionId?: string; usedCount: number }
    >();

    for (const r of rows) {
      const opts = safeJsonParse<Record<string, unknown>>(r.options, {});
      const sessionId =
        typeof opts.sessionId === 'string' ? opts.sessionId : undefined;

      // Collect uploaded reference images
      const inputUrls = safeJsonParse<string[]>(r.inputImageUrls, []);
      const optUrls = Array.isArray(opts.referenceImageUrls)
        ? (opts.referenceImageUrls as string[])
        : [];
      for (const u of [...inputUrls, ...optUrls]) {
        if (typeof u === 'string' && u.startsWith('http')) {
          const prev = refMap.get(u);
          if (prev) {
            prev.usedCount += 1;
          } else {
            refMap.set(u, {
              url: u,
              createdAt: r.createdAt.toISOString(),
              sessionId,
              usedCount: 1,
            });
          }
        }
      }

      if (r.status !== 'completed') continue;

      const parsedRes = safeJsonParse<{
        expiresAt?: string;
        mediaUrls?: string[];
        imageUrls?: string[];
      }>(r.taskResult, {});
      if (isExpired(parsedRes)) continue;
      const urls = parsedRes.mediaUrls || parsedRes.imageUrls || [];
      const mediaUrl = urls[0];
      if (!mediaUrl) continue;

      const isStitch = r.model === 'ffmpeg-stitch';
      const def = getModelDefinition(r.model);
      const isVideo =
        r.mediaType === 'video' || /\.(mp4|webm|mov)(\?|$)/i.test(mediaUrl);

      assets.push({
        id: r.id,
        mediaType: isVideo ? 'video' : 'image',
        mediaUrl,
        model: r.model,
        modelName: isStitch ? 'FFmpeg Stitch' : def.name,
        prompt: r.prompt,
        title:
          (typeof opts.title === 'string' && opts.title.trim()) ||
          r.prompt.slice(0, 56),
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
        costCredits: r.costCredits,
        sessionId,
        favorite: Boolean(opts.favorite),
        expiresAt: parsedRes.expiresAt,
        createdAt: (r.completedAt || r.createdAt).toISOString(),
      });
    }

    const references = Array.from(refMap.values());

    return Response.json({
      assets,
      references,
      counts: {
        all: assets.length,
        image: assets.filter((a) => a.mediaType === 'image').length,
        video: assets.filter((a) => a.mediaType === 'video').length,
        favorite: assets.filter((a) => a.favorite).length,
        refs: references.length,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to load assets';
    return Response.json({ error: msg }, { status: 500 });
  }
}
