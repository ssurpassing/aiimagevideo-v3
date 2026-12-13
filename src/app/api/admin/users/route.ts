import { directoryQuery, directoryCsv } from '@/lib/ops/directory';
import { ensureOps, record } from '@/lib/ops/events';
import crypto from 'crypto';
import { and, eq, inArray } from 'drizzle-orm';
import { checkAdminAccess } from '@/lib/auth/admin-guard';
import {
  consumeUserCredits,
  getUserCreditSummary,
  grantUserCredits,
} from '@/lib/billing/credits';
import { getDb } from '@/lib/db';
import {
  role,
  user,
  userRole,
} from '@/lib/db/schema';

export async function GET(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  await ensureOps();
  const params = new URL(req.url).searchParams;
  const [result] = await getDb().execute(directoryQuery(params));
  const headers = { 'Cache-Control': 'private, no-store' };
  if (params.get('export') === 'csv') {
    return new Response(directoryCsv(result.users as Record<string, unknown>[]), {
      headers: { ...headers, 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="users.csv"' },
    });
  }
  return Response.json(result, { headers });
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

  if (body.action !== 'grant_credits' && body.action !== 'deduct_credits') {
    return Response.json(
      { error: 'Invalid action; must be grant_credits or deduct_credits' },
      { status: 400 }
    );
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
