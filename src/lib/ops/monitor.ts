import { refreshSearchConsole, refreshAnalytics } from './search-console';
import { sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { ensureOps, control, eventSQL, saveSQL, record } from './events';
import { inventory, machine, kieBalance } from './probes';
import { localDay, windowFor } from './range';
import { metrics, refundReceipt } from './metrics';

export const alertSQL = sql`select
 (select count(*) from "order" o where left(o.order_no,6)='v3ord_' and o.status='paid' and o.credits_amount>0 and coalesce(o.paid_at,o.created_at) at time zone 'UTC'<now()-interval '5 minutes' and not exists(select 1 from credit c where c.order_no=o.order_no and transaction_type='grant')) uncredited,
 (select count(*) from ai_task t where scene='v3-studio' and status='failed' and cost_credits>0 and not ${refundReceipt}) refunds,
 (select count(*) from ai_task where scene='v3-studio' and status in ('pending','processing') and created_at at time zone 'UTC'<now()-case when media_type='video' then interval '120 minutes' else interval '30 minutes' end) stalled,
 (select count(*) from v3_system_event where source in ('r2-cleanup','r2-mirror') and created_at>now()-interval '15 minutes') storageErrors,
 (select max(at) from v3_ops_event where kind='cleanup') cleaned,
 (select max(finished_at) from v3_kb_harvest_run where status='completed') harvested,
 (select coalesce(sum(cost_credits),0)/1.1 from ai_task where scene='v3-studio' and status='completed' and created_at at time zone 'UTC'>=now()-interval '24 hours') spend,
 (select coalesce(sum(cost_credits),0) from ai_task where scene='v3-studio' and status='completed' and created_at at time zone 'UTC'>=now()-interval '48 hours' and created_at at time zone 'UTC'<now()-interval '24 hours') prior,
 (select count(*) from ai_task where scene='v3-studio' and status in ('completed','failed') and updated_at at time zone 'UTC'>=now()-interval '15 minutes') settled,
 (select count(*) from ai_task where scene='v3-studio' and status='failed' and updated_at at time zone 'UTC'>=now()-interval '15 minutes') failed`;

type Alerts = Record<string, number>;
export function changes(previous: Alerts, current: Alerts) {
  return [...new Set([...Object.keys(previous), ...Object.keys(current)])]
    .filter((key) => (previous[key] != null) !== (current[key] != null))
    .map((key) => ({ key, open: current[key] != null, value: current[key] ?? 0 }));
}

async function notify(key: string, open: boolean, value: number) {
  const token = process.env.OPS_TELEGRAM_TOKEN,
    chat = process.env.OPS_TELEGRAM_CHAT_ID;
  if (!token || !chat) return;
  const ok = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    redirect: 'error',
    body: JSON.stringify({
      chat_id: chat,
      text: ['V3', open ? 'ALERT' : 'RESOLVED', key, value].join(' · '),
    }),
    signal: AbortSignal.timeout(7000),
  }).then(
    (r) => r.ok,
    () => false,
  );
  if (!ok) await record('deliveryError', key);
}

export async function monitor() {
  await ensureOps();
  const db = getDb();
  const prev = await control<Partial<Awaited<ReturnType<typeof machine>>>>('machine', {});
  const host = await machine();
  await db.execute(saveSQL('machine', host));
  await record('sample', 'host', null, host);
  const now = Date.now();
  const lastInventory = await control<Partial<Awaited<ReturnType<typeof inventory>>>>('inventory', {});
  let store = lastInventory;
  if (!store.at || now - store.at > 3600000) {
    try {
      store = await inventory();
      await db.execute(saveSQL('inventory', store));
    } catch {
      await record('service', 'R2-list', null, { ok: false });
    }
  }
  let balance = await control<{ at: number; value: number | null }>('balance', { at: 0, value: null });
  if (now - balance.at > 10 * 60000) {
    balance = { at: now, value: await kieBalance().catch(() => null) };
    await db.execute(saveSQL('balance', balance));
    await record('service', 'Kie balance', null, { ok: balance.value != null });
  }
  const [s] = await db.execute(alertSQL);
  const flags: Alerts = {};
  for (const [key, threshold] of [
    ['cpu', 80],
    ['ram', 85],
    ['container', 85],
    ['disk', 80],
    ['dbpct', 80],
    ['dbms', 500],
  ] as const) {
    if (Number(host[key]) >= threshold && Number(prev[key]) >= threshold) flags[key] = Number(host[key]);
  }
  for (const key of ['uncredited', 'refunds', 'stalled'])
    if (Number(s[key]) > 0) flags[key] = Number(s[key]);
  if (Number(s.storageerrors) >= 3) flags.storageErrors = Number(s.storageerrors);
  if (Number(s.settled) >= 20 && Number(s.failed) / Number(s.settled) > 0.15)
    flags.failed = Math.round((100 * Number(s.failed)) / Number(s.settled));
  if (balance.value == null) flags.unavailable = 1;
  if (balance.value != null && (balance.value <= 0 || balance.value < Number(s.spend) * 2))
    flags.balance = balance.value;
  if (Number(s.prior) > 100 && Number(s.spend) * 1.1 > Number(s.prior) * 2)
    flags.cost = Math.round(Number(s.spend) * 1.1);
  if (store.at && !store.partial && (!store.backup || now - store.backup > 26 * 3600000))
    flags.backup = store.backup ? Math.floor((now - store.backup) / 3600000) : 0;
  if (!store.at || now - store.at > 7200000) flags.inventory = 1;
  if (!s.harvested || now - Date.parse(String(s.harvested)) > 26 * 3600000) flags.harvest = 1;
  if (s.cleaned ? now - Date.parse(String(s.cleaned)) > 1800000 : host.uptime > 1800) flags.cleanup = 1;
  const transitions = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(310053)`);
    const [old] = await tx.execute(sql`select value from v3_ops_control where key='alerts'`);
    const updates = changes((old?.value as Alerts) || {}, flags);
    for (const u of updates)
      await tx.execute(eventSQL(u.open ? 'alert' : 'resolved', u.key, null, { value: u.value }));
    await tx.execute(saveSQL('alerts', flags));
    return updates;
  });
  for (const u of transitions) await notify(u.key, u.open, u.value);
  await Promise.all([
    refreshSearchConsole(now).catch(() => record('service', 'GSC', null, { ok: false })),
    refreshAnalytics(now).catch(() => record('service', 'GA4', null, { ok: false })),
  ]);
  const day = localDay(now - 86400000);
  // Atomically claim daily rollup under a transaction advisory lock so rolling/multi-instance deploys never double-run metrics or LLM billing
  const claimedDaily = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(310054)`);
    const [cur] = await tx.execute(sql`select value from v3_ops_control where key='dailyDay'`);
    if (cur?.value === day) return false;
    await tx.execute(saveSQL('dailyDay', day));
    return true;
  });
  if (claimedDaily) {
    try {
      const data = await metrics(windowFor(new URLSearchParams('period=yesterday')), false);
      const stats = ((data.stats as Array<Record<string, unknown>>) || []).filter((s) => s.slot == null);
      await record('daily', day, null, {
        stats,
        models: ((data.models as unknown[]) || []).slice(0, 5),
        flags,
      });
      const locale = process.env.OPS_DAILY_AI_LOCALE ?? 'zh';
      if (locale && ['zh', 'en'].includes(locale)) {
        const { dailyAnalysis } = await import('./daily');
        await dailyAnalysis(locale).catch(() => record('service', 'AI report', null, { ok: false }));
      }
      await db.execute(
        sql`delete from v3_ops_event where at<now()-interval '210 days' and kind not in ('audit','daily','alert','resolved','registration')`,
      );
    } catch (err) {
      // Release claim on failure so next cycle can retry
      await db.execute(saveSQL('dailyDay', '')).catch(() => {});
      throw err;
    }
  }
}
