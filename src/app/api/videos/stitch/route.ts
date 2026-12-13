import {stitchAndSave} from '@/lib/media/stitch';
import type {StitchTransition} from '@/lib/media/ffmpeg';
import { getCurrentUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { assertTrustedUserMediaUrl } from '@/lib/storage/r2';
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

    const trustedClips = [];
    for (const c of clips) {
      const safeUrl = await assertTrustedUserMediaUrl(c.url, user.id);
      trustedClips.push({ url: safeUrl, title: c.title });
    }

    const transition: StitchTransition =
      body.transition === 'crossfade' ? 'crossfade' : 'cut';
    const filmTitle =
      (body.title || '').trim() ||
      `Stitched Film (${trustedClips.length} scenes)`;

    return Response.json(await stitchAndSave(user.id, trustedClips, transition, filmTitle, body.sessionId));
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
