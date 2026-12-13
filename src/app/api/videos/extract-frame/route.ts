import { record } from '@/lib/ops/events';
import { getCurrentUser } from '@/lib/auth';
import { extractLastFrameToR2 } from '@/lib/media/ffmpeg';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { assertTrustedUserMediaUrl } from '@/lib/storage/r2';
import { logSystemEvent } from '@/lib/telemetry';

export const maxDuration = 60;

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: 'Please sign in first' }, { status: 401 });
  }

  const rl = checkRateLimit(`extract-frame:${user.id}`, { maxRequests: 15, windowMs: 60_000 });
  if (!rl.allowed) {
    return Response.json(
      { error: 'Too many frame extraction requests. Please wait a moment.' },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as { videoUrl?: string };
    const videoUrl = (body.videoUrl || '').trim();
    if (!videoUrl) {
      return Response.json({ error: 'videoUrl is required' }, { status: 400 });
    }

    const safeVideoUrl = await assertTrustedUserMediaUrl(videoUrl, user.id);
    const result = await extractLastFrameToR2(safeVideoUrl);
    await record('frame', '', user.id);
    return Response.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to extract final frame';
    await logSystemEvent({
      level: 'error',
      source: 'api-videos-extract-frame',
      route: '/api/videos/extract-frame',
      statusCode: 500,
      message: msg,
      userId: user.id,
    });
    return Response.json({ error: msg }, { status: 500 });
  }
}
