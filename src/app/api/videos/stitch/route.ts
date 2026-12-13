import { videoExpiry } from '@/lib/storage/retention';
import crypto from 'crypto';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { aiTask } from '@/lib/db/schema';
import { stitchVideosToR2, type StitchTransition } from '@/lib/media/ffmpeg';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { logSystemEvent } from '@/lib/telemetry';

export const maxDuration = 180;

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: 'Please sign in first' }, { status: 401 });
  }

  const rl = checkRateLimit(`video-stitch:${user.id}`, { maxRequests: 6, windowMs: 60_000 });
  if (!rl.allowed) {
    return Response.json(
      { error: 'Too many stitch requests. Please wait a minute before starting another.' },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as {
      clips?: Array<{ url: string; title?: string }>;
      transition?: StitchTransition;
      title?: string;
      sessionId?: string;
    };

    const clips = Array.isArray(body.clips)
      ? body.clips.filter((c) => c && typeof c.url === 'string' && c.url.trim().length > 0)
      : [];

    if (clips.length < 2) {
      return Response.json(
        { error: 'Please select at least 2 video clips to stitch.' },
        { status: 400 }
      );
    }
    if (clips.length > 8) {
      return Response.json(
        { error: 'You can stitch up to 8 video clips at once.' },
        { status: 400 }
      );
    }

    const transition: StitchTransition =
      body.transition === 'crossfade' ? 'crossfade' : 'cut';
    const filmTitle =
      (body.title || '').trim() ||
      `Stitched Film (${clips.length} scenes)`;

    const expiresAt = await videoExpiry(user.id);
    const stitched = await stitchVideosToR2({
      expiresAt,
      clipUrls: clips.map((c) => c.url.trim()),
      transition,
    });

    // Record stitched full commercial into ai_task (0 credits) so it immediately appears in My Assets!
    const db = getDb();
    const taskId = crypto.randomUUID();
    const now = new Date();
    const resolution =
      stitched.height >= 1080 && stitched.width >= 1080
        ? '1080p'
        : stitched.height >= 1280 || stitched.width >= 1280
          ? '720p'
          : `${stitched.height}p`;

    await db.insert(aiTask).values({
      id: taskId,
      userId: user.id,
      mediaType: 'video',
      provider: 'ffmpeg',
      model: 'ffmpeg-stitch',
      prompt: `Stitched ${clips.length} video clips (${transition}): ${clips
        .map((c, idx) => `#${idx + 1} ${c.title || 'Scene'}`)
        .join(' → ')}`,
      options: JSON.stringify({
        title: filmTitle,
        aspectRatio: stitched.aspectRatio,
        resolution,
        durationSec: Math.round(stitched.totalDurationSec),
        sessionId: body.sessionId || undefined,
        transition,
        clipCount: clips.length,
        sourceUrls: clips.map((c) => c.url.trim()),
      }),
      status: 'completed',
      createdAt: now,
      updatedAt: now,
      completedAt: now,
      taskResult: JSON.stringify({
        expiresAt,
        mediaUrls: [stitched.videoUrl],
        imageUrls: [stitched.videoUrl],
      }),
      costCredits: 0,
      scene: 'v3-stitch',
    });

    return Response.json({
      taskId,
      videoUrl: stitched.videoUrl,
      expiresAt,
      totalDurationSec: stitched.totalDurationSec,
      aspectRatio: stitched.aspectRatio,
      resolution,
      title: filmTitle,
      clipCount: clips.length,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to stitch videos';
    await logSystemEvent({
      level: 'error',
      source: 'api-videos-stitch',
      route: '/api/videos/stitch',
      statusCode: 500,
      message: msg,
      userId: user.id,
    });
    return Response.json({ error: msg }, { status: 500 });
  }
}
