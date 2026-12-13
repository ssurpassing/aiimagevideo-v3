import { and, asc, desc, eq, gt, isNull, or, sql } from 'drizzle-orm';
import { getCurrentUser } from '@/lib/auth';
import { getUserCreditSummary, getUserRecentTransactions, toCreditNum } from '@/lib/billing/credits';
import { getDb } from '@/lib/db';
import { account, aiTask, credit, order, subscription, user as userTable } from '@/lib/db/schema';

function extractTaskOutputUrl(taskResult: string | null): string | null {
  if (!taskResult) return null;
  try {
    const parsed = JSON.parse(taskResult) as {
      mediaUrls?: string[];
      imageUrls?: string[];
      url?: string;
    };
    return parsed.mediaUrls?.[0] || parsed.imageUrls?.[0] || parsed.url || null;
  } catch {
    return taskResult.startsWith('http') ? taskResult : null;
  }
}

export async function GET() {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return Response.json({
      authenticated: false,
      balance: 0,
      subscription: null,
      subscriptions: [],
      transactions: [],
      activeGrants: [],
      recentTasks: [],
      stats: { totalGranted: 0, totalConsumed: 0, renderCount: 0 },
      hasStripeCustomer: false,
    });
  }

  const db = getDb();
  const now = new Date();

  const [
    summary,
    transactions,
    userRows,
    accountRows,
    subRows,
    activeGrants,
    ledgerAgg,
    recentTasksRows,
    stripeOrderRows,
  ] = await Promise.all([
    getUserCreditSummary(sessionUser.id),
    getUserRecentTransactions(sessionUser.id, 40),
    db
      .select({
        id: userTable.id,
        name: userTable.name,
        email: userTable.email,
        emailVerified: userTable.emailVerified,
        image: userTable.image,
        createdAt: userTable.createdAt,
      })
      .from(userTable)
      .where(eq(userTable.id, sessionUser.id))
      .limit(1),
    db
      .select({ providerId: account.providerId })
      .from(account)
      .where(eq(account.userId, sessionUser.id)),
    db
      .select({
        id: subscription.id,
        subscriptionNo: subscription.subscriptionNo,
        planName: subscription.planName,
        productName: subscription.productName,
        status: subscription.status,
        amount: subscription.amount,
        currency: subscription.currency,
        interval: subscription.interval,
        creditsAmount: subscription.creditsAmount,
        currentPeriodStart: subscription.currentPeriodStart,
        currentPeriodEnd: subscription.currentPeriodEnd,
        paymentProvider: subscription.paymentProvider,
        paymentUserId: subscription.paymentUserId,
        canceledAt: subscription.canceledAt,
        createdAt: subscription.createdAt,
      })
      .from(subscription)
      .where(eq(subscription.userId, sessionUser.id))
      .orderBy(desc(subscription.createdAt))
      .limit(10),
    db
      .select({
        id: credit.id,
        transactionScene: credit.transactionScene,
        credits: credit.credits,
        remainingCredits: credit.remainingCredits,
        description: credit.description,
        expiresAt: credit.expiresAt,
        createdAt: credit.createdAt,
      })
      .from(credit)
      .where(
        and(
          eq(credit.userId, sessionUser.id),
          eq(credit.transactionType, 'grant'),
          eq(credit.status, 'active'),
          gt(credit.remainingCredits, '0'),
          or(isNull(credit.expiresAt), gt(credit.expiresAt, now))
        )
      )
      .orderBy(asc(credit.expiresAt), asc(credit.createdAt))
      .limit(12),
    db
      .select({
        totalGranted: sql<string>`coalesce(sum(case when ${credit.transactionType} = 'grant' then ${credit.credits} else 0 end), 0)`,
        totalConsumed: sql<string>`coalesce(sum(case when ${credit.transactionType} = 'consume' then abs(${credit.credits}) else 0 end), 0)`,
      })
      .from(credit)
      .where(eq(credit.userId, sessionUser.id)),
    db
      .select({
        id: aiTask.id,
        mediaType: aiTask.mediaType,
        model: aiTask.model,
        status: aiTask.status,
        costCredits: aiTask.costCredits,
        prompt: aiTask.prompt,
        taskResult: aiTask.taskResult,
        createdAt: aiTask.createdAt,
      })
      .from(aiTask)
      .where(eq(aiTask.userId, sessionUser.id))
      .orderBy(desc(aiTask.createdAt))
      .limit(20),
    db
      .select({ paymentUserId: order.paymentUserId })
      .from(order)
      .where(eq(order.userId, sessionUser.id))
      .orderBy(desc(order.createdAt))
      .limit(5),
  ]);

  const profileRow = userRows[0];
  const providers = Array.from(new Set(accountRows.map((a) => a.providerId).filter(Boolean)));
  const hasStripeCustomer =
    subRows.some((s) => s.paymentUserId?.startsWith('cus_')) ||
    stripeOrderRows.some((o) => o.paymentUserId?.startsWith('cus_'));

  return Response.json({
    authenticated: true,
    user: {
      id: sessionUser.id,
      name: profileRow?.name || sessionUser.name,
      email: profileRow?.email || sessionUser.email,
      image: profileRow?.image || sessionUser.image || null,
      emailVerified: Boolean(profileRow?.emailVerified),
      createdAt: profileRow?.createdAt || null,
      providers,
    },
    balance: summary.balance,
    stats: {
      totalGranted: toCreditNum(ledgerAgg[0]?.totalGranted),
      totalConsumed: toCreditNum(ledgerAgg[0]?.totalConsumed),
      renderCount: recentTasksRows.length,
    },
    activeGrants: activeGrants.map((g) => ({
      id: g.id,
      scene: g.transactionScene || 'grant',
      total: toCreditNum(g.credits),
      remaining: toCreditNum(g.remainingCredits),
      description: g.description,
      expiresAt: g.expiresAt,
      createdAt: g.createdAt,
    })),
    subscription: summary.activeSubscription,
    subscriptions: subRows.map((s) => ({
      id: s.id,
      subscriptionNo: s.subscriptionNo,
      planName: s.planName,
      productName: s.productName,
      status: s.status,
      amount: s.amount,
      currency: s.currency,
      interval: s.interval,
      creditsAmount: s.creditsAmount,
      currentPeriodEnd: s.currentPeriodEnd,
      paymentProvider: s.paymentProvider,
      canceledAt: s.canceledAt,
      createdAt: s.createdAt,
    })),
    hasStripeCustomer,
    transactions,
    recentTasks: recentTasksRows.map((t) => ({
      id: t.id,
      mediaType: t.mediaType,
      model: t.model,
      status: t.status,
      costCredits: t.costCredits,
      prompt: t.prompt.slice(0, 140),
      outputUrl: extractTaskOutputUrl(t.taskResult),
      createdAt: t.createdAt,
    })),
  });
}
