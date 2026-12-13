import {record} from '@/lib/ops/events';
import { billingTotals } from '@/lib/ops/metrics';
import { desc, eq, sql } from 'drizzle-orm';
import { checkAdminAccess } from '@/lib/auth/admin-guard';
import { toCreditNum } from '@/lib/billing/credits';
import { getSwrCached } from '@/lib/cache/server-cache';
import { getDb } from '@/lib/db';
import {
  aiTask,
  role,
  subscription,
  user,
  userRole,
  v3AiOpsReport,
  v3CreativeSession,
} from '@/lib/db/schema';

export async function GET(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  const url = new URL(req.url);
  const forceFresh = url.searchParams.get('fresh') === '1';

  const inspect=url.searchParams.get('inspect')==='1';
  if(inspect) await record('audit','inspect',access.user?.id);
  const payload = await getSwrCached(
    'admin:analytics:'+inspect,
    { ttlMs: 25_000, staleMs: 120_000, forceFresh },
    async () => {
      const db = getDb();

      // Batch 1 (5 light queries)
      const [users, userCountRes, roleRows, subs, creditAggs] = await Promise.all([
        db.select().from(user).orderBy(desc(user.createdAt)).limit(80),
        db.execute(sql`SELECT count(*)::int AS total FROM "user"`),
        db
          .select({ userId: userRole.userId, roleName: role.name })
          .from(userRole)
          .innerJoin(role, eq(userRole.roleId, role.id)),
        db.select().from(subscription).orderBy(desc(subscription.createdAt)).limit(200),
        db.execute(sql`
          SELECT
            user_id,
            coalesce(sum(remaining_credits) FILTER (WHERE transaction_type = 'grant' AND status = 'active' AND (expires_at IS NULL OR expires_at > now())), 0)::text AS balance,
            coalesce(sum(abs(credits)) FILTER (WHERE transaction_type = 'consume'), 0)::text AS spent
          FROM credit
          GROUP BY user_id
        `),
      ]);
      const realTotalUsers = Number(
        (Array.from(userCountRes)[0] as { total?: number } | undefined)?.total ?? users.length
      );

      // Batch 2 (4 light queries — extract compact text + tool names inside Postgres, never transfer huge JSONB blobs!)
      const [sessions, compactMsgsRes, pbBreakdownRes, savedReports] = await Promise.all([
        db
          .select({
            id: v3CreativeSession.id,
            userId: v3CreativeSession.userId,
            userEmail: user.email,
            title: inspect ? v3CreativeSession.title : v3CreativeSession.id,
            vertical: v3CreativeSession.vertical,
            playbookSlug: v3CreativeSession.playbookSlug,
            assetCount: sql<number>`coalesce(jsonb_array_length(${v3CreativeSession.generatedAssetsJson}), 0)::int`,
            createdAt: v3CreativeSession.createdAt,
            updatedAt: v3CreativeSession.updatedAt,
          })
          .from(v3CreativeSession)
          .leftJoin(user, eq(v3CreativeSession.userId, user.id))
          .orderBy(desc(v3CreativeSession.updatedAt))
          .limit(25),
        db.execute(sql`
          SELECT
            m.session_id,
            m.role,
            m.created_at,
            case when ${inspect} then coalesce(
              (SELECT string_agg(left(p->>'text', 280), ' ')
               FROM jsonb_array_elements(m.parts_json) p
               WHERE p->>'type' = 'text'),
              ''
            ) else '' end AS text_preview,
            coalesce(
              (SELECT array_agg(DISTINCT replace(p->>'type', 'tool-', ''))
               FROM jsonb_array_elements(m.parts_json) p
               WHERE (p->>'type') LIKE 'tool-%'),
              ARRAY[]::text[]
            ) AS tools
          FROM v3_creative_message m
          ORDER BY m.created_at DESC
          LIMIT 80
        `),
        db.execute(sql`
          SELECT vertical, media_type, count(*)::int AS total, coalesce(sum(views_count), 0)::int AS views
          FROM v3_kb_playbook
          WHERE status = 'published'
          GROUP BY vertical, media_type
          ORDER BY count(*) DESC
        `),
        db
          .select()
          .from(v3AiOpsReport)
          .orderBy(desc(v3AiOpsReport.createdAt))
          .limit(10),
      ]);

      const taskCounts = await db
        .select({
          userId: aiTask.userId,
          total: sql<number>`count(*)::int`,
        })
        .from(aiTask)
        .groupBy(aiTask.userId);

      const taskMap = new Map<string, number>();
      let totalRenders = 0;
      for (const t of taskCounts) {
        const n = Number(t.total || 0);
        taskMap.set(t.userId, n);
        totalRenders += n;
      }

      const roleMap = new Map<string, string[]>();
      for (const r of roleRows) {
        const arr = roleMap.get(r.userId) || [];
        arr.push(r.roleName);
        roleMap.set(r.userId, arr);
      }

      const creditMap = new Map<string, { balance: number; spent: number }>();
      for (const row of Array.from(creditAggs) as Array<Record<string, unknown>>) {
        creditMap.set(String(row.user_id), {
          balance: Math.round(toCreditNum(String(row.balance || '0'))),
          spent: Math.round(toCreditNum(String(row.spent || '0'))),
        });
      }

      const subByUser = new Map<string, (typeof subs)[number]>();
      for (const s of subs) {
        if (s.status === 'active' && !subByUser.has(s.userId)) subByUser.set(s.userId, s);
      }

      const msgsBySession = new Map<
        string,
        Array<{ role: string; text: string; tools: string[]; createdAt: string }>
      >();
      const rawMsgs = Array.from(compactMsgsRes) as Array<Record<string, unknown>>;
      for (const m of [...rawMsgs].reverse()) {
        const sid = String(m.session_id || '');
        const arr = msgsBySession.get(sid) || [];
        const toolsArr = Array.isArray(m.tools) ? (m.tools as string[]).filter(Boolean) : [];
        arr.push({
          role: String(m.role || 'user'),
          text: String(m.text_preview || ''),
          tools: toolsArr,
          createdAt: m.created_at
            ? new Date(String(m.created_at)).toISOString()
            : new Date().toISOString(),
        });
        msgsBySession.set(sid, arr);
      }

      const personas = users.map((u) => {
        const roles = roleMap.get(u.id) || [];
        const isAdmin = roles.includes('admin') || roles.includes('super_admin');
        const sub = subByUser.get(u.id);
        const cred = creditMap.get(u.id) || { balance: 0, spent: 0 };
        const uSessions = sessions.filter((s) => s.userId === u.id);
        const renderCount = taskMap.get(u.id) || 0;
        const verticals = Array.from(new Set(uSessions.map((s) => s.vertical).filter(Boolean)));

        let segment = 'Free Explorer';
        if (isAdmin) segment = 'Founder / Admin';
        else if (sub && (sub.amount || 0) >= 3000) segment = 'Pro / Power Subscriber';
        else if (sub) segment = 'Active Paid Subscriber';
        else if (uSessions.length >= 2) segment = 'High-Intent Creator';

        return {
          id: u.id,
          name: u.name,
          email: u.email,
          segment,
          planName: sub?.planName || 'Free',
          monthlyUsd: sub
            ? Number(
                (
                  ((sub.interval === 'year' ? (sub.amount || 0) / 12 : sub.amount || 0)) / 100
                ).toFixed(2)
              )
            : 0,
          balance: cred.balance,
          spentCredits: cred.spent,
          boardCount: uSessions.length,
          renderCount,
          verticals,
          joinedAt: u.createdAt,
        };
      });

      const [totals] = await db.execute(billingTotals);
      const mrrCents = Number(totals.mrr);

      const sessionRecords = sessions.map((s) => {
        const transcript = msgsBySession.get(s.id) || [];
        const toolsUsed = Array.from(new Set(transcript.flatMap((t) => t.tools)));
        return {
          id: s.id,
          title: s.title,
          vertical: s.vertical,
          userEmail: s.userEmail || 'Guest Visitor',
          playbookSlug: s.playbookSlug,
          assetCount: Number(s.assetCount || 0),
          messageCount: transcript.length,
          toolsUsed,
          updatedAt: s.updatedAt,
          transcript: transcript.slice(0, 10),
        };
      });

      return {
        growth: {
          totalUsers: realTotalUsers,
          paidSubscribers: Number(totals.paying),
          paidConversionPct:
            realTotalUsers > 0
              ? Number(((Number(totals.paying) / realTotalUsers) * 100).toFixed(1))
              : 0,
          mrrUsd: Number((mrrCents / 100).toFixed(2)),
          totalBoards: Number(totals.boards),
          totalMessages: Number(totals.messages),
          totalRenders,
          playbookMix: Array.from(pbBreakdownRes).map((r) => {
            const row = r as Record<string, unknown>;
            return {
              vertical: String(row.vertical || 'general'),
              mediaType: String(row.media_type || 'image'),
              count: Number(row.total || 0),
              views: Number(row.views || 0),
            };
          }),
        },
        personas,
        sessions: sessionRecords,
        savedReports,
      };
    }
  );

  return Response.json(payload,{headers:{'Cache-Control':'private,no-store'}});
}
