import { videoExpiry } from '@/lib/storage/retention';
import crypto from 'crypto';
import { getDb } from '@/lib/db';
import { aiTask } from '@/lib/db/schema';
import { stitchVideosToR2, type StitchTransition } from '@/lib/media/ffmpeg';

export async function stitchAndSave(
  userId: string,
  clips: Array<{ url: string; title?: string }>,
  transition: StitchTransition,
  filmTitle: string,
  sessionId?: string,
) {
  const expiresAt = await videoExpiry(userId);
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
    userId: userId,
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
      sessionId: sessionId || undefined,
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

  return {
    taskId,
    videoUrl: stitched.videoUrl,
    expiresAt,
    totalDurationSec: stitched.totalDurationSec,
    aspectRatio: stitched.aspectRatio,
    resolution,
    title: filmTitle,
    clipCount: clips.length,
  };
}
