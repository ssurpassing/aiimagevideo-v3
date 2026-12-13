import { desc, sql } from 'drizzle-orm';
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

      // Read-only reconciliation. Keep legacy orders and other products out of V3 counts.
      const issues = await db.execute(sql`
        (select 'uncredited' as kind, o.order_no as ref, o.created_at as at
          from "order" o where o.status = 'paid' and o.credits_amount > 0
          and left(o.order_no, 6) = 'v3ord_' and not exists
            (select 1 from credit c where c.order_no = o.order_no and c.transaction_type = 'grant')
          order by o.created_at desc limit 50)
        union all
        (select 'refunds', t.id, t.created_at from ai_task t
          where t.scene = 'v3-studio' and t.status = 'failed' and t.cost_credits > 0
          and not exists (select 1 from credit c where c.transaction_no = 'v3refund_' || t.id
            or (c.user_id = t.user_id and c.transaction_scene = 'refund'
                and c.description like '%(' || left(t.id, 8) || ')'))
          order by t.created_at desc limit 50)
        union all
        (select 'stalled', id, created_at from ai_task
          where scene = 'v3-studio' and status in ('pending','processing')
            and created_at < now() - case when media_type = 'video' then interval '120 minutes' else interval '30 minutes' end
          order by created_at limit 50)
      `);
      const [storage] = await db.execute(sql`
        select count(*)::int as errors from v3_system_event
        where source in ('r2-cleanup','r2-mirror') and created_at > now() - interval '24 hours'
      `);

      const activeSubs = subscriptions.filter((s) => s.status === 'active');
      const mrrCents = activeSubs.reduce((sum, s) => {
        const amt = s.amount || 0;
        return sum + (s.interval === 'year' ? Math.round(amt / 12) : amt);
      }, 0);

      return {
        issues,
        storageErrors: storage.errors,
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
