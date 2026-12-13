import Stripe from 'stripe';
import { desc, eq } from 'drizzle-orm';
import { getCurrentUser } from '@/lib/auth';
import { getAppBaseUrl, getDb, getRuntimeConfigs } from '@/lib/db';
import { order, subscription } from '@/lib/db/schema';

export async function POST() {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return Response.json({ error: 'Please sign in first.' }, { status: 401 });
  }

  const configs = await getRuntimeConfigs();
  const secretKey = configs.stripe_secret_key || process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    return Response.json({ error: 'Stripe billing portal is not configured yet.' }, { status: 503 });
  }

  try {
    const db = getDb();
    const [subs, orders] = await Promise.all([
      db
        .select({ paymentUserId: subscription.paymentUserId })
        .from(subscription)
        .where(eq(subscription.userId, sessionUser.id))
        .orderBy(desc(subscription.createdAt))
        .limit(5),
      db
        .select({ paymentUserId: order.paymentUserId })
        .from(order)
        .where(eq(order.userId, sessionUser.id))
        .orderBy(desc(order.createdAt))
        .limit(5),
    ]);

    let customerId =
      subs.find((s) => s.paymentUserId?.startsWith('cus_'))?.paymentUserId ||
      orders.find((o) => o.paymentUserId?.startsWith('cus_'))?.paymentUserId ||
      null;

    const stripe = new Stripe(secretKey);

    // Only fall back to Stripe email lookup if the user's email has been verified
    if (!customerId && sessionUser.email && sessionUser.emailVerified) {
      const found = await stripe.customers.list({ email: sessionUser.email, limit: 1 });
      customerId = found.data[0]?.id || null;
    }

    if (!customerId) {
      return Response.json(
        { error: 'No active Stripe billing profile found for your account yet.' },
        { status: 404 }
      );
    }

    const portal = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${getAppBaseUrl()}/settings/billing?tab=billing`,
    });

    return Response.json({ url: portal.url });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Failed to open Stripe billing portal.' },
      { status: 500 }
    );
  }
}
