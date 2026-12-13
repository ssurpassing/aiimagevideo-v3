import { and, eq, gt, isNull, or } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { order, subscription } from '@/lib/db/schema';

export const videoDays = (member: boolean, pack: boolean) => member ? 30 : pack ? 7 : 3;

// Snapshot entitlement once, when rendering finishes. Exhausting a pack does not revoke it.
export async function videoExpiry(userId: string, now = new Date(), db = getDb()) {
  const [member] = await db.select({ id: subscription.id }).from(subscription).where(and(
    eq(subscription.userId, userId), eq(subscription.status, 'active'),
    or(isNull(subscription.currentPeriodEnd), gt(subscription.currentPeriodEnd, now))
  )).limit(1);
  const [pack] = member ? [] : await db.select({ id: order.id }).from(order).where(and(
    eq(order.userId, userId), eq(order.status, 'paid'), eq(order.paymentType, 'one-time')
  )).limit(1);
  return new Date(now.getTime() + videoDays(!!member, !!pack) * 86_400_000).toISOString();
}

export function expiredVideoKey(key: string, now: number) {
  const match = /^v3\/retained\/(\d{13})\/[a-f0-9-]+\.(mp4|webm)$/.exec(key);
  return !!match && Number(match[1]) <= now;
}

export function isExpired(result: { expiresAt?: string }, now = Date.now()) {
  return !!result.expiresAt && Date.parse(result.expiresAt) <= now;
}
