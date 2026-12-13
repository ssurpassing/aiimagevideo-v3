import { record } from '@/lib/ops/events';
import crypto from 'crypto';
import { and, count, desc, eq, gt, ilike, inArray, isNull, or, sql } from 'drizzle-orm';
import { checkAdminAccess } from '@/lib/auth/admin-guard';
import {
  consumeUserCredits,
  getUserCreditSummary,
  grantUserCredits,
  toCreditNum,
} from '@/lib/billing/credits';
import { getDb } from '@/lib/db';
import {
  aiTask,
  credit,
  role,
  subscription,
  user,
  userRole,
} from '@/lib/db/schema';

export async function GET(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  const url = new URL(req.url);
  const q = (url.searchParams.get('q') || '').trim();
  const rawLimit = Number(url.searchParams.get('limit') || 50);
  const limit = Math.min(100, Math.max(10, Number.isFinite(rawLimit) ? Math.floor(rawLimit) : 50));

  const db = getDb();
  const now = new Date();

  const users = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      image: user.image,
      createdAt: user.createdAt,
    })
    .from(user)
    .where(
      q
        ? or(ilike(user.email, `%${q}%`), ilike(user.name, `%${q}%`))
        : undefined
    )
    .orderBy(desc(user.createdAt))
    .limit(limit);

  const [roleRows, creditSums, subRows, taskCounts] = await Promise.all([
    db
      .select({
        userId: userRole.userId,
        roleName: role.name,
      })
      .from(userRole)
      .innerJoin(role, eq(userRole.roleId, role.id)),
    db
      .select({
        userId: credit.userId,
        balance: sql<string>`coalesce(sum(${credit.remainingCredits}), 0)`,
      })
      .from(credit)
      .where(
        and(
          eq(credit.transactionType, 'grant'),
          eq(credit.status, 'active'),
          gt(credit.remainingCredits, '0'),
          or(isNull(credit.expiresAt), gt(credit.expiresAt, now))
        )
      )
      .groupBy(credit.userId),
    db
      .select({
        userId: subscription.userId,
        planName: subscription.planName,
        status: subscription.status,
        amount: subscription.amount,
        interval: subscription.interval,
        currentPeriodEnd: subscription.currentPeriodEnd,
      })
      .from(subscription)
      .where(eq(subscription.status, 'active')),
    db
      .select({
        userId: aiTask.userId,
        total: count(),
      })
      .from(aiTask)
      .groupBy(aiTask.userId),
  ]);

  const roleMap = new Map<string, string[]>();
  for (const r of roleRows) {
    const arr = roleMap.get(r.userId) || [];
    arr.push(r.roleName);
    roleMap.set(r.userId, arr);
  }

  const creditMap = new Map<string, number>();
  for (const c of creditSums) {
    creditMap.set(c.userId, Math.round(toCreditNum(c.balance) * 100) / 100);
  }

  const subMap = new Map<string, (typeof subRows)[number]>();
  for (const s of subRows) {
    if (!subMap.has(s.userId)) subMap.set(s.userId, s);
  }

  const taskMap = new Map<string, number>();
  for (const t of taskCounts) {
    taskMap.set(t.userId, Number(t.total || 0));
  }

  const enriched = users.map((u) => {
    const roles = roleMap.get(u.id) || [];
    const sub = subMap.get(u.id) || null;
    return {
      ...u,
      roles,
      isAdmin: roles.includes('admin') || roles.includes('super_admin'),
      balance: creditMap.get(u.id) || 0,
      activeSubscription: sub,
      taskCount: taskMap.get(u.id) || 0,
    };
  });

  return Response.json({ users: enriched, total: enriched.length });
}

export async function POST(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  let body: {
    action: 'grant_credits' | 'deduct_credits';
    userId: string;
    amount: number;
    validDays?: number;
    description?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const amountNum = Number(body.amount);
  if (!body.userId || !Number.isFinite(amountNum) || amountNum <= 0 || amountNum > 1_000_000) {
    return Response.json(
      { error: 'Valid userId and positive finite credit amount are required' },
      { status: 400 }
    );
  }
  body.amount = amountNum;

  const db = getDb();
  const target = await db
    .select({ id: user.id, email: user.email })
    .from(user)
    .where(eq(user.id, body.userId))
    .limit(1);

  if (!target[0]) {
    return Response.json({ error: 'User not found' }, { status: 404 });
  }

  try {
    if (body.action === 'deduct_credits') {
      await consumeUserCredits({
        userId: target[0].id,
        userEmail: target[0].email,
        amount: body.amount,
        scene: 'admin_adjustment',
        description: body.description?.trim() || 'Admin manual credit deduction',
      });
    } else {
      await grantUserCredits({
        userId: target[0].id,
        userEmail: target[0].email,
        amount: body.amount,
        validDays: body.validDays && body.validDays > 0 ? body.validDays : undefined,
        scene: 'gift',
        description: body.description?.trim() || 'Admin manual credit grant',
      });
    }

    const updated = await getUserCreditSummary(target[0].id);
    await record('audit', 'users:' + req.method, access.user?.id, {target: body.userId, action: body.action, amount: amountNum});
    return Response.json({ ok: true, balance: updated.balance });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Credit adjustment failed' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  let body: { userId: string; makeAdmin: boolean };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  if (!body.userId) {
    return Response.json({ error: 'userId required' }, { status: 400 });
  }

  if (access.user && access.user.id === body.userId && !body.makeAdmin) {
    return Response.json(
      { error: 'Cannot revoke your own admin role while signed in' },
      { status: 400 }
    );
  }

  const db = getDb();
  let adminRole = await db
    .select()
    .from(role)
    .where(eq(role.name, 'admin'))
    .limit(1);

  if (!adminRole[0]) {
    const roleId = crypto.randomUUID();
    await db
      .insert(role)
      .values({ id: roleId, name: 'admin', title: 'Administrator', status: 'active' });
    adminRole = [{ id: roleId, name: 'admin', title: 'Administrator', status: 'active' }];
  }

  const adminRoleId = adminRole[0].id;

  if (body.makeAdmin) {
    const existing = await db
      .select()
      .from(userRole)
      .where(and(eq(userRole.userId, body.userId), eq(userRole.roleId, adminRoleId)))
      .limit(1);
    if (!existing[0]) {
      await db.insert(userRole).values({
        id: crypto.randomUUID(),
        userId: body.userId,
        roleId: adminRoleId,
      });
    }
  } else {
    const elevatedRoles = await db
      .select({ id: role.id })
      .from(role)
      .where(inArray(role.name, ['admin', 'super_admin']));
    const elevatedIds = elevatedRoles.map((r) => r.id);
    if (elevatedIds.length > 0) {
      await db
        .delete(userRole)
        .where(
          and(eq(userRole.userId, body.userId), inArray(userRole.roleId, elevatedIds))
        );
    }
  }

  await record('audit', 'users:' + req.method, access.user?.id, {target: body.userId, action: body.makeAdmin ? 'promote':'revoke'});
  return Response.json({ ok: true, isAdmin: body.makeAdmin });
}
