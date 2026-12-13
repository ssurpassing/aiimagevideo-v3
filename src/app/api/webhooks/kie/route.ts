import {
  handleKieWebhook,
  verifyKieCallbackToken,
} from '@/lib/ai/media-engine';
import { logSystemEvent } from '@/lib/telemetry';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const url = new URL(req.url);
  const tid = (url.searchParams.get('tid') || '').trim();
  const sig = (url.searchParams.get('sig') || '').trim();

  const valid = await verifyKieCallbackToken(tid, sig);
  if (!valid) {
    await logSystemEvent({
      level: 'warn',
      source: 'kie-webhook',
      route: '/api/webhooks/kie',
      statusCode: 401,
      message: 'Rejected Kie webhook with invalid or missing HMAC signature',
      meta: { tid: tid.slice(0, 16) },
    });
    return Response.json({ error: 'Invalid signature' }, { status: 401 });
  }

  try {
    const payload = (await req.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    const outcome = await handleKieWebhook({
      internalTaskId: tid,
      payload,
    });

    if (!outcome.found) {
      return Response.json({ ok: false, error: 'Task not found' }, { status: 404 });
    }

    return Response.json({
      ok: true,
      taskId: tid,
      status: outcome.result.status,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Webhook processing failed';
    await logSystemEvent({
      level: 'error',
      source: 'kie-webhook',
      route: '/api/webhooks/kie',
      statusCode: 500,
      message: `Kie webhook error for task ${tid}: ${msg}`,
    });
    return Response.json({ error: msg }, { status: 500 });
  }
}
