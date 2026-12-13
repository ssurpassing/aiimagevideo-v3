import { getCurrentUser } from '@/lib/auth';
import { submitMediaTask } from '@/lib/ai/media-engine';
import { logSystemEvent } from '@/lib/telemetry';

export const maxDuration = 60;

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      { error: 'Please sign in to generate images or videos.', code: 'UNAUTHORIZED' },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as {
      prompt?: string;
      model?: string;
      aspectRatio?: string;
      resolution?: string;
      durationSec?: number;
      referenceImageUrls?: string[];
      referenceRoles?: Array<{ url: string; role: string }>;
      sessionId?: string;
      cardId?: string;
      title?: string;
    };

    if (!body.prompt || !body.prompt.trim()) {
      return Response.json({ error: 'Prompt is required' }, { status: 400 });
    }

    const submitted = await submitMediaTask({
      userId: user.id,
      userEmail: user.email,
      prompt: body.prompt.trim(),
      model: body.model || 'nano-banana-3',
      aspectRatio: body.aspectRatio,
      resolution: body.resolution,
      durationSec: body.durationSec,
      referenceImageUrls: body.referenceImageUrls,
      referenceRoles: body.referenceRoles,
      sessionId: body.sessionId,
      cardId: body.cardId,
      title: body.title,
    });

    return Response.json(submitted);
  } catch (err) {
    const e = err as Error & { code?: string };
    const status = e.code === 'INSUFFICIENT_CREDITS' ? 402 : e.code === 'INVALID_MEDIA_PARAMS' ? 400 : 500;
    if (status >= 500) {
      await logSystemEvent({
        level: 'error',
        source: 'api-generate',
        route: '/api/generate',
        statusCode: status,
        message: e.message || 'Media generation failed',
        userId: user.id,
      });
    }
    return Response.json({ error: e.message, code: e.code }, { status });
  }
}
