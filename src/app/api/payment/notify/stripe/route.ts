import Stripe from 'stripe';
import { record } from '@/lib/ops/events';
import { handleStripeWebhook } from '@/lib/billing/stripe';

export async function POST(req: Request) {
  try {
    const signature = req.headers.get('stripe-signature') || '';
    const rawBody = await req.text();
    const res = await handleStripeWebhook(rawBody, signature);
    await record('service', 'Stripe', null, {ok:true});
    return Response.json({ ok: true, ...res });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Stripe webhook failed';
    const customStatus = (err as { statusCode?: number } | null)?.statusCode;
    const isSigError =
      err instanceof Stripe.errors.StripeSignatureVerificationError ||
      /signature|No signatures found|timestamp|payload/i.test(msg);
    const status = isSigError ? 400 : customStatus === 503 ? 503 : 500;
    await record('service', 'Stripe', null, {ok:false});
    console.error('[v3/stripe-webhook]', err);
    return Response.json({ error: 'Webhook failed' }, { status });
  }
}
