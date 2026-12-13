import Stripe from 'stripe';
import crypto from 'crypto';
import { and, eq, ne } from 'drizzle-orm';
import { getAppBaseUrl, getDb, getRuntimeConfigs } from '@/lib/db';
import { credit, order, subscription } from '@/lib/db/schema';
import { grantUserCredits } from './credits';
import { PLANS } from './stripe-plans';

export { PLANS };

export async function getStripeClient() {
  const configs = await getRuntimeConfigs();
  const secretKey = configs.stripe_secret_key || process.env.STRIPE_SECRET_KEY || '';
  if (!secretKey) {
    throw new Error('Stripe secret key is not configured');
  }
  return {
    stripe: new Stripe(secretKey),
    signingSecret: configs.stripe_signing_secret || process.env.STRIPE_SIGNING_SECRET || '',
  };
}

export async function createSubscriptionCheckout(params: {
  userId: string;
  userEmail: string;
  planId: string;
}) {
  const plan = PLANS.find((p) => p.id === params.planId);
  if (!plan) throw new Error('Invalid plan selected');

  const { stripe } = await getStripeClient();
  const db = getDb();
  const baseUrl = getAppBaseUrl();
  const orderNo = `v3ord_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const isOneTime = plan.mode === 'one-time' || plan.interval === 'one_time';

  const session = await stripe.checkout.sessions.create({
    mode: isOneTime ? 'payment' : 'subscription',
    customer_email: params.userEmail,
    line_items: [
      {
        price_data: {
          currency: 'usd',
          unit_amount: plan.priceCents,
          ...(isOneTime
            ? {}
            : { recurring: { interval: plan.interval as 'month' | 'year' } }),
          product_data: {
            name: `AIImageVideo ${plan.productName}`,
            description: isOneTime
              ? `${plan.credits.toLocaleString()} credits (one-time top-up, never expires)`
              : `${plan.credits.toLocaleString()} credits per ${plan.interval}`,
          },
        },
        quantity: 1,
      },
    ],
    metadata: {
      order_no: orderNo,
      user_id: params.userId,
      plan_id: plan.id,
      payment_type: isOneTime ? 'one-time' : 'subscription',
      credits_amount: String(plan.credits),
      credits_valid_days: String(plan.validDays),
    },
    ...(isOneTime
      ? {}
      : {
          subscription_data: {
            metadata: {
              order_no: orderNo,
              user_id: params.userId,
              plan_id: plan.id,
            },
          },
        }),
    success_url: `${baseUrl}/settings/billing?checkout=success`,
    cancel_url: `${baseUrl}/pricing?checkout=canceled`,
  });

  await db.insert(order).values({
    id: crypto.randomUUID(),
    orderNo,
    userId: params.userId,
    userEmail: params.userEmail,
    status: 'created',
    amount: plan.priceCents,
    currency: 'usd',
    productId: plan.id,
    paymentType: isOneTime ? 'one-time' : 'subscription',
    paymentInterval: isOneTime ? 'one_time' : plan.interval,
    paymentProvider: 'stripe',
    paymentSessionId: session.id,
    checkoutInfo: JSON.stringify({ planId: plan.id, mode: plan.mode }),
    checkoutUrl: session.url || '',
    creditsAmount: plan.credits,
    creditsValidDays: plan.validDays,
    planName: plan.name,
    productName: plan.productName,
  });

  return { checkoutUrl: session.url, orderNo };
}

/**
 * Stripe webhook handler preserving 100% continuity for existing active
 * subscriptions (Basic Monthly & Estándar Mensual) plus all new checkouts.
 */
export async function handleStripeWebhook(rawBody: string, signature: string) {
  const { stripe, signingSecret } = await getStripeClient();
  if (!signingSecret) {
    throw new Error('Stripe webhook signing secret is missing');
  }

  const event = stripe.webhooks.constructEvent(rawBody, signature, signingSecret);
  return settleStripeEvent(event, stripe, getDb());
}

export async function settleStripeEvent(event: Stripe.Event, stripe: Stripe, store: ReturnType<typeof getDb>) {
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const sess = event.data.object as Stripe.Checkout.Session;
    if (sess.payment_status !== 'paid') {
      return { handled: true, skipped: `payment_status:${sess.payment_status}` };
    }
    const orderNo = sess.metadata?.order_no;
    if (!orderNo) return { handled: false, reason: 'missing_order_no' };

    const subId = typeof sess.subscription === 'string' ? sess.subscription : sess.subscription?.id;
    const now = new Date();

    const subObj = subId ? await stripe.subscriptions.retrieve(subId) : null;
    return store.transaction(async (db) => {
      // Atomic state claim prevents concurrent Stripe webhook deliveries from double-granting credits
      const claimed = await db
        .update(order)
        .set({
          status: 'paid',
          paidAt: now,
          paymentEmail: sess.customer_details?.email || undefined,
          paymentAmount: sess.amount_total ?? undefined,
          paymentCurrency: sess.currency || undefined,
          subscriptionId: subId || null,
          paymentUserId: typeof sess.customer === 'string' ? sess.customer : null,
          updatedAt: now,
        })
        .where(and(eq(order.orderNo, orderNo), ne(order.status, 'paid')))
        .returning();

      const ord = claimed[0];
      if (!ord) return { handled: true, duplicate: true };

      if (ord.paymentType === 'subscription' && !subId) throw new Error('Missing Stripe subscription');
      const isOneTime = ord.paymentType === 'one-time' || !subId;
      const subNo = subId ? `v3sub_${Date.now()}_${crypto.randomBytes(2).toString('hex')}` : null;

      let periodEnd: Date | undefined;
      if (subId && subNo) {
        await db
          .update(order)
          .set({ subscriptionNo: subNo })
          .where(eq(order.id, ord.id));

        const itemPeriod = subObj?.items?.data[0]?.current_period_end ? subObj.items.data[0] : (subObj as unknown as {
          current_period_start?: number; current_period_end?: number;
        });
        const periodStart = itemPeriod?.current_period_start
          ? new Date(itemPeriod.current_period_start * 1000)
          : now;
        periodEnd = itemPeriod?.current_period_end
          ? new Date(itemPeriod.current_period_end * 1000)
          : new Date(now.getTime() + (ord.creditsValidDays || 30) * 86_400_000);

        await db.insert(subscription).values({
          id: crypto.randomUUID(),
          subscriptionNo: subNo,
          userId: ord.userId,
          userEmail: ord.userEmail,
          status: 'active',
          paymentProvider: 'stripe',
          subscriptionId: subId,
          productId: ord.productId,
          amount: ord.amount,
          currency: ord.currency,
          interval: ord.paymentInterval || 'month',
          currentPeriodStart: periodStart,
          currentPeriodEnd: periodEnd,
          planName: ord.planName,
          productName: ord.productName,
          creditsAmount: ord.creditsAmount,
          creditsValidDays: ord.creditsValidDays || 30,
          paymentUserId: typeof sess.customer === 'string' ? sess.customer : null,
        });
      }

      if (ord.creditsAmount && ord.creditsAmount > 0) {
        await grantUserCredits({
          userId: ord.userId,
          userEmail: ord.userEmail || undefined,
          amount: ord.creditsAmount,
          expiresAt: periodEnd,
          scene: isOneTime ? 'payment' : 'subscription',
          description: isOneTime
            ? `${ord.productName || 'Credit Pack'} top-up credits`
            : `${ord.productName || 'Subscription'} initial credits`,
          orderNo: ord.orderNo,
          subscriptionNo: subNo || undefined,
        }, db);
      }
      return { handled: true, event: event.type, mode: isOneTime ? 'one-time' : 'subscription' };
    });
  }

  if (event.type === 'invoice.payment_succeeded') {
    const invoice = event.data.object as Stripe.Invoice;
    if (invoice.billing_reason !== 'subscription_cycle') {
      return { handled: true, skipped: invoice.billing_reason };
    }
    // Support BOTH Stripe API v2025+ (invoice.parent.subscription_details) AND legacy API (invoice.subscription)
    const legacySub = (invoice as unknown as { subscription?: string | { id?: string } }).subscription;
    const parentSub = invoice.parent?.subscription_details?.subscription ?? legacySub;
    const subId = typeof parentSub === 'string' ? parentSub : parentSub?.id;
    if (!subId) return { handled: false, reason: 'missing_subscription_id' };

    return store.transaction(async (db) => {
      const invoiceKey = invoice.id || event.id;
      const found = await db
        .select()
        .from(subscription)
        .where(
          and(eq(subscription.paymentProvider, 'stripe'), eq(subscription.subscriptionId, subId))
        )
        .limit(1).for('update');
      const existingSub = found[0];
      if (!existingSub) throw new Error('Renewal arrived before subscription');

      // The subscription row lock serializes cycle changes and duplicate deliveries.
      const existingGrant = await db
        .select({ id: credit.id })
        .from(credit)
        .where(and(eq(credit.orderNo, invoiceKey), eq(credit.transactionScene, 'renewal')))
        .limit(1);
      if (existingGrant[0]) {
        return { handled: true, duplicate: true, invoiceId: invoiceKey };
      }

      const lines = invoice.lines?.data || [];
      const linePeriod = lines.find(line => line.parent?.type === 'subscription_item_details'
        && !line.parent.subscription_item_details?.proration)?.period ?? lines[0]?.period;
      const periodStart = linePeriod?.start ? new Date(linePeriod.start * 1000) : new Date();
      const periodEnd = linePeriod?.end
        ? new Date(linePeriod.end * 1000)
        : new Date(Date.now() + (existingSub.creditsValidDays || 30) * 86_400_000);

      if (!existingSub.currentPeriodEnd || existingSub.currentPeriodEnd <= periodEnd) {
        await db
          .update(subscription)
          .set({
            status: 'active',
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
            updatedAt: new Date(),
          })
          .where(eq(subscription.id, existingSub.id));
      }

      if (existingSub.creditsAmount && existingSub.creditsAmount > 0) {
        await grantUserCredits({
          userId: existingSub.userId,
          userEmail: existingSub.userEmail || undefined,
          amount: existingSub.creditsAmount,
          expiresAt: periodEnd,
          scene: 'renewal',
          paidCents: invoice.amount_paid,
          description: `${existingSub.productName || existingSub.planName || 'Subscription'} renewal credits`,
          orderNo: invoiceKey || undefined,
          subscriptionNo: existingSub.subscriptionNo,
        }, db);
      }
      return { handled: true, event: event.type, renewed: existingSub.subscriptionNo };
    });
  }

  if (
    event.type === 'customer.subscription.updated' ||
    event.type === 'customer.subscription.deleted'
  ) {
    const db = store;
    const subObj = event.data.object as Stripe.Subscription;
    const found = await db
      .select()
      .from(subscription)
      .where(
        and(
          eq(subscription.paymentProvider, 'stripe'),
          eq(subscription.subscriptionId, subObj.id)
        )
      )
      .limit(1);
    const existingSub = found[0];
    if (!existingSub) {
      // Retry out-of-order subscription events arriving right before checkout.session.completed
      const ageSec = Math.floor(Date.now() / 1000) - (event.created || 0);
      if (ageSec < 600) {
        const retryErr = new Error('Subscription not yet created; retry shortly') as Error & {
          statusCode?: number;
        };
        retryErr.statusCode = 503;
        throw retryErr;
      }
      return { handled: false, reason: 'subscription_not_found' };
    }

    const status =
      event.type === 'customer.subscription.deleted' ? 'canceled' : subObj.status || 'active';

    const subItem = subObj.items?.data?.[0];
    const rawPeriodStart =
      subItem?.current_period_start ??
      (subObj as unknown as { current_period_start?: number }).current_period_start;
    const rawPeriodEnd =
      subItem?.current_period_end ??
      (subObj as unknown as { current_period_end?: number }).current_period_end;
    const rawCancelEnd = subObj.cancel_at ?? rawPeriodEnd;

    await db
      .update(subscription)
      .set({
        status,
        currentPeriodStart: rawPeriodStart
          ? new Date(rawPeriodStart * 1000)
          : existingSub.currentPeriodStart,
        currentPeriodEnd: rawPeriodEnd
          ? new Date(rawPeriodEnd * 1000)
          : existingSub.currentPeriodEnd,
        canceledAt: subObj.canceled_at
          ? new Date(subObj.canceled_at * 1000)
          : existingSub.canceledAt,
        canceledEndAt:
          subObj.cancel_at_period_end && rawCancelEnd
            ? new Date(rawCancelEnd * 1000)
            : subObj.cancel_at
              ? new Date(subObj.cancel_at * 1000)
              : existingSub.canceledEndAt,
        updatedAt: new Date(),
      })
      .where(eq(subscription.id, existingSub.id));

    return { handled: true, event: event.type, status };
  }

  return { handled: false, ignored: event.type };
}
