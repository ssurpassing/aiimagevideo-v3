import { desc } from 'drizzle-orm';
import { checkAdminAccess } from '@/lib/auth/admin-guard';
import { getSwrCached } from '@/lib/cache/server-cache';
import { getDb } from '@/lib/db';
import { credit, order, subscription } from '@/lib/db/schema';

export async function GET(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  const url = new URL(req.url);
  const forceFresh = url.searchParams.get('fresh') === '1';

  const payload = await getSwrCached(
    'admin:billing',
    { ttlMs: 25_000, staleMs: 120_000, forceFresh },
    async () => {
      const db = getDb();
      const [subscriptions, orders, transactions] = await Promise.all([
        db.select().from(subscription).orderBy(desc(subscription.createdAt)).limit(100),
        db.select().from(order).orderBy(desc(order.createdAt)).limit(100),
        db
          .select({
            id: credit.id,
            userId: credit.userId,
            userEmail: credit.userEmail,
            transactionNo: credit.transactionNo,
            transactionType: credit.transactionType,
            transactionScene: credit.transactionScene,
            credits: credit.credits,
            remainingCredits: credit.remainingCredits,
            description: credit.description,
            expiresAt: credit.expiresAt,
            status: credit.status,
            createdAt: credit.createdAt,
          })
          .from(credit)
          .orderBy(desc(credit.createdAt))
          .limit(100),
      ]);

      const activeSubs = subscriptions.filter((s) => s.status === 'active');
      const mrrCents = activeSubs.reduce((sum, s) => {
        const amt = s.amount || 0;
        return sum + (s.interval === 'year' ? Math.round(amt / 12) : amt);
      }, 0);

      return {
        summary: {
          activeCount: activeSubs.length,
          mrrCents,
          orderCount: orders.length,
          ledgerCount: transactions.length,
        },
        subscriptions,
        orders,
        transactions,
      };
    }
  );

  return Response.json(payload);
}
