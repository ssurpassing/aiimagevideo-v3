import { desc, eq, sql } from 'drizzle-orm';
import { checkAdminAccess } from '@/lib/auth/admin-guard';
import { toCreditNum } from '@/lib/billing/credits';
import { getSwrCached } from '@/lib/cache/server-cache';
import { getDb, getRuntimeConfigs } from '@/lib/db';
import {
  aiTask,
  subscription,
  user,
  v3KbHarvestRun,
} from '@/lib/db/schema';

type ScalarKpiRow = {
  total_users: number;
  total_active_credits: string;
  published_playbooks: number;
  draft_playbooks: number;
  total_boards: number;
  total_tasks: number;
  completed_tasks: number;
  failed_tasks: number;
  total_orders: number;
};

export async function GET(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  const url = new URL(req.url);
  const forceFresh = url.searchParams.get('fresh') === '1';

  const payload = await getSwrCached(
    'admin:overview',
    { ttlMs: 25_000, staleMs: 120_000, forceFresh },
    async () => {
      const db = getDb();

      const [kpiRes, activeSubs, recentTasks, recentRuns, runtimeCfg] = await Promise.all([
        db.execute(sql`
          SELECT
            (SELECT count(*)::int FROM "user") AS total_users,
            (SELECT coalesce(sum(remaining_credits), 0)::text FROM credit
              WHERE transaction_type = 'grant'
                AND status = 'active'
                AND remaining_credits > 0
                AND (expires_at IS NULL OR expires_at > now())
            ) AS total_active_credits,
            (SELECT count(*)::int FROM v3_kb_playbook WHERE status = 'published') AS published_playbooks,
            (SELECT count(*)::int FROM v3_kb_playbook WHERE status = 'draft') AS draft_playbooks,
            (SELECT count(*)::int FROM v3_creative_session) AS total_boards,
            (SELECT count(*)::int FROM ai_task) AS total_tasks,
            (SELECT count(*)::int FROM ai_task WHERE status = 'completed') AS completed_tasks,
            (SELECT count(*)::int FROM ai_task WHERE status = 'failed') AS failed_tasks,
            (SELECT count(*)::int FROM "order") AS total_orders
        `),
        db
          .select({
            id: subscription.id,
            userEmail: subscription.userEmail,
            planName: subscription.planName,
            productName: subscription.productName,
            amount: subscription.amount,
            currency: subscription.currency,
            interval: subscription.interval,
            creditsAmount: subscription.creditsAmount,
            status: subscription.status,
            currentPeriodEnd: subscription.currentPeriodEnd,
            paymentProvider: subscription.paymentProvider,
          })
          .from(subscription)
          .where(eq(subscription.status, 'active'))
          .orderBy(desc(subscription.createdAt)),
        db
          .select({
            id: aiTask.id,
            model: aiTask.model,
            status: aiTask.status,
            costCredits: aiTask.costCredits,
            prompt: aiTask.prompt,
            createdAt: aiTask.createdAt,
            userEmail: user.email,
          })
          .from(aiTask)
          .leftJoin(user, eq(aiTask.userId, user.id))
          .orderBy(desc(aiTask.createdAt))
          .limit(8),
        db
          .select({
            id: v3KbHarvestRun.id,
            triggerType: v3KbHarvestRun.triggerType,
            status: v3KbHarvestRun.status,
            reposScanned: v3KbHarvestRun.reposScanned,
            promptsFound: v3KbHarvestRun.promptsFound,
            playbooksAdded: v3KbHarvestRun.playbooksAdded,
            startedAt: v3KbHarvestRun.startedAt,
          })
          .from(v3KbHarvestRun)
          .orderBy(desc(v3KbHarvestRun.startedAt))
          .limit(5),
        getRuntimeConfigs(),
      ]);

      const kpiRow = (Array.from(kpiRes)[0] || {}) as Partial<ScalarKpiRow>;

      const mrrCents = activeSubs.reduce((sum, s) => {
        const amt = s.amount || 0;
        if (s.interval === 'year') return sum + Math.round(amt / 12);
        return sum + amt;
      }, 0);

      return {
        isLocalBypass: access.isLocalBypass,
        kpis: {
          totalUsers: Number(kpiRow.total_users || 0),
          activeSubscriptions: activeSubs.length,
          mrrCents,
          totalActiveCredits: Math.round(toCreditNum(kpiRow.total_active_credits)),
          publishedPlaybooks: Number(kpiRow.published_playbooks || 0),
          draftPlaybooks: Number(kpiRow.draft_playbooks || 0),
          totalBoards: Number(kpiRow.total_boards || 0),
          totalTasks: Number(kpiRow.total_tasks || 0),
          completedTasks: Number(kpiRow.completed_tasks || 0),
          failedTasks: Number(kpiRow.failed_tasks || 0),
          totalOrders: Number(kpiRow.total_orders || 0),
        },
        health: {
          llmModel: runtimeCfg.backend_agent_model || 'Unconfigured',
          llmProvider: runtimeCfg.backend_agent_provider_type || 'Unconfigured',
          hasLlmKey: Boolean(runtimeCfg.backend_agent_api_key || runtimeCfg.openrouter_api_key),
          hasKieKey: Boolean(runtimeCfg.kie_api_key),
          hasStripeKey: Boolean(runtimeCfg.stripe_secret_key),
          hasR2: Boolean(
            runtimeCfg.r2_bucket_name &&
              (runtimeCfg.r2_access_key || runtimeCfg.r2_access_key_id) &&
              (runtimeCfg.r2_secret_key || runtimeCfg.r2_secret_access_key)
          ),
        },
        activeSubscriptionsList: activeSubs,
        recentTasks,
        recentRuns,
      };
    }
  );

  return Response.json(payload);
}
