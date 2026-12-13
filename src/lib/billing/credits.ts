import crypto from 'crypto';
import { and, asc, desc, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { aiTask, credit, subscription } from '@/lib/db/schema';

type LedgerTx = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];

export function toCreditNum(value: string | number | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? Math.round(n * 10000) / 10000 : 0;
}

export async function getUserCreditSummary(userId: string) {
  const db = getDb();
  const now = new Date();

  const activeGrants = await db
    .select({
      id: credit.id,
      remainingCredits: credit.remainingCredits,
      expiresAt: credit.expiresAt,
      transactionScene: credit.transactionScene,
    })
    .from(credit)
    .where(
      and(
        eq(credit.userId, userId),
        eq(credit.transactionType, 'grant'),
        eq(credit.status, 'active'),
        gt(credit.remainingCredits, '0'),
        or(isNull(credit.expiresAt), gt(credit.expiresAt, now))
      )
    )
    .orderBy(asc(credit.expiresAt));

  const balance = activeGrants.reduce((sum, g) => sum + toCreditNum(g.remainingCredits), 0);

  const activeSub = await db
    .select()
    .from(subscription)
    .where(and(eq(subscription.userId, userId), eq(subscription.status, 'active')))
    .orderBy(desc(subscription.createdAt))
    .limit(1);

  return {
    balance: Math.round(balance * 100) / 100,
    activeSubscription: activeSub[0] || null,
  };
}

export async function getUserRecentTransactions(userId: string, limit = 20) {
  const db = getDb();
  return db
    .select({
      id: credit.id,
      transactionNo: credit.transactionNo,
      transactionType: credit.transactionType,
      transactionScene: credit.transactionScene,
      credits: credit.credits,
      remainingCredits: credit.remainingCredits,
      description: credit.description,
      expiresAt: credit.expiresAt,
      createdAt: credit.createdAt,
    })
    .from(credit)
    .where(eq(credit.userId, userId))
    .orderBy(desc(credit.createdAt))
    .limit(limit);
}

/**
 * Atomic FIFO credit debit compatible with the production credit ledger.
 */
export async function consumeUserCredits(params: {
  userId: string;
  userEmail?: string;
  amount: number;
  description: string;
  scene?: string;
  metadata?: Record<string, unknown>;
}, db: LedgerTx | ReturnType<typeof getDb> = getDb()) {
  const amount = Math.round(params.amount * 10000) / 10000;
  if (amount <= 0) throw new Error('Credit amount must be positive');

  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`credit:${params.userId}`}, 0))`);

    const now = new Date();
    const grants = await tx
      .select()
      .from(credit)
      .where(
        and(
          eq(credit.userId, params.userId),
          eq(credit.transactionType, 'grant'),
          eq(credit.status, 'active'),
          gt(credit.remainingCredits, '0'),
          or(isNull(credit.expiresAt), gt(credit.expiresAt, now))
        )
      )
      .orderBy(asc(credit.expiresAt), asc(credit.createdAt));

    const available = grants.reduce((sum, g) => sum + toCreditNum(g.remainingCredits), 0);
    if (available < amount) {
      const err = new Error(
        `Insufficient credits: need ${amount}, available ${Math.round(available * 100) / 100}`
      );
      (err as Error & { code?: string }).code = 'INSUFFICIENT_CREDITS';
      throw err;
    }

    let remaining = amount;
    const consumedDetails: Array<{ creditId: string; amount: number }> = [];

    for (const g of grants) {
      if (remaining <= 0) break;
      const gRem = toCreditNum(g.remainingCredits);
      if (gRem <= 0) continue;
      const take = Math.min(remaining, gRem);
      const nextRem = Math.max(0, Math.round((gRem - take) * 10000) / 10000);
      await tx
        .update(credit)
        .set({ remainingCredits: nextRem.toFixed(4), updatedAt: now })
        .where(eq(credit.id, g.id));
      consumedDetails.push({ creditId: g.id, amount: take });
      remaining = Math.round((remaining - take) * 10000) / 10000;
    }

    const txId = crypto.randomUUID();
    const txNo = `v3_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

    await tx.insert(credit).values({
      id: txId,
      userId: params.userId,
      userEmail: params.userEmail || null,
      transactionNo: txNo,
      transactionType: 'consume',
      transactionScene: params.scene || 'v3_generation',
      credits: (-amount).toFixed(4),
      remainingCredits: '0.0000',
      description: params.description,
      status: 'active',
      consumedDetail: JSON.stringify(consumedDetails),
      metadata: params.metadata ? JSON.stringify(params.metadata) : null,
      createdAt: now,
      updatedAt: now,
    });

    return { creditId: txId, transactionNo: txNo, consumedDetails };
  });
}

export async function grantUserCredits(params: {
  userId: string;
  userEmail?: string;
  amount: number;
  validDays?: number;
  expiresAt?: Date;
  paidCents?: number;
  scene: 'subscription' | 'renewal' | 'payment' | 'gift' | 'refund';
  description: string;
  orderNo?: string;
  subscriptionNo?: string;
}, db: LedgerTx | ReturnType<typeof getDb> = getDb()) {
  const now = new Date();
  const expiresAt = params.expiresAt ?? (params.validDays
    ? new Date(now.getTime() + params.validDays * 86_400_000)
    : null);
  const id = crypto.randomUUID();
  const txNo = params.scene === 'renewal' && params.orderNo ? 'v3renew_' + params.orderNo : `v3g_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

  await db.insert(credit).values({
    id,
    userId: params.userId,
    userEmail: params.userEmail || null,
    orderNo: params.orderNo || null,
    subscriptionNo: params.subscriptionNo || null,
    transactionNo: txNo,
    transactionType: 'grant',
    transactionScene: params.scene,
    metadata: params.paidCents != null ? JSON.stringify({ paidCents: params.paidCents }) : null,
    credits: params.amount.toFixed(4),
    remainingCredits: params.amount.toFixed(4),
    description: params.description,
    expiresAt,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  });

  return { id, transactionNo: txNo };
}

// The receipt has zero balance. Restore the original grants with their own expiry.
export async function failAndRefund(taskId: string, reason: string, db = getDb()) {
  return db.transaction(async (tx) => {
    const [task] = await tx.update(aiTask)
      .set({ status: 'failed', errorMessage: reason, updatedAt: new Date() })
      .where(and(eq(aiTask.id, taskId), inArray(aiTask.status, ['pending', 'processing'])))
      .returning({ id: aiTask.id, user: aiTask.userId, debit: aiTask.creditId, cost: aiTask.costCredits });
    if (!task) return false;
    if (!task.cost) return true;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${'credit:' + task.user}, 0))`);
    const [debit] = await tx.select().from(credit).where(and(
      eq(credit.id, task.debit || ''), eq(credit.userId, task.user), eq(credit.transactionType, 'consume')
    ));
    const parts: Array<{ creditId: string; amount: number }> = JSON.parse(debit?.consumedDetail || '[]');
    if (toCreditNum(parts.reduce((sum, p) => sum + p.amount, 0)) !== task.cost)
      throw new Error('Missing debit breakdown for ' + taskId);
    for (const part of parts) {
      const [restored] = await tx.update(credit).set({
        remainingCredits: sql`${credit.remainingCredits} + ${part.amount}`, updatedAt: new Date(),
      }).where(and(eq(credit.id, part.creditId), eq(credit.userId, task.user),
        eq(credit.transactionType, 'grant'))).returning({ id: credit.id });
      if (!restored) throw new Error('Missing original credit for ' + taskId);
    }
    await tx.insert(credit).values({
      id: crypto.randomUUID(), userId: task.user, transactionNo: 'v3refund_' + taskId,
      transactionType: 'grant', transactionScene: 'refund', credits: String(task.cost),
      remainingCredits: '0', status: 'active', description: 'Refund ' + taskId,
      metadata: JSON.stringify({ taskId, debitId: task.debit }),
    });
    return true;
  });
}
