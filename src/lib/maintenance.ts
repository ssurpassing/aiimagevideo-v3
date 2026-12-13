import { monitor } from './ops/monitor';
import { ensureOps, record, saveSQL } from './ops/events';
import { and, asc, eq, inArray, lt, sql } from 'drizzle-orm';
import { getDb } from './db';
import { aiTask } from './db/schema';
import { pollMediaTask } from './ai/media-engine';
import { purgeExpiredVideos } from './storage/r2';
import { logSystemEvent } from './telemetry';

const globalMaint = globalThis as unknown as { __v3MaintenanceStarted?: boolean };

async function claimLease(name: string, ttlMs: number): Promise<boolean> {
  try {
    await ensureOps();
    const db = getDb();
    const key = 'lease:' + name;
    const now = Date.now();
    return await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(310055)`);
      const [row] = await tx.execute(sql`select value from v3_ops_control where key=${key}`);
      const until = Number((row?.value as { until?: number } | undefined)?.until || 0);
      if (until > now) return false;
      await tx.execute(saveSQL(key, { until: now + ttlMs }));
      return true;
    });
  } catch {
    return true;
  }
}

async function reconcile() {
  if (!(await claimLease('task-retry', 4 * 60_000))) return;
  const db = getDb();
  const tasks = await db.select({ id: aiTask.id }).from(aiTask).where(and(
    eq(aiTask.scene, 'v3-studio'), eq(aiTask.provider, 'kie'),
    inArray(aiTask.status, ['pending', 'processing']),
    lt(aiTask.updatedAt, new Date(Date.now() - 5 * 60_000))
  )).orderBy(asc(aiTask.updatedAt)).limit(40);
  for (const task of tasks) {
    try {
      await db.update(aiTask).set({ updatedAt: new Date() }).where(eq(aiTask.id, task.id));
      await pollMediaTask(task.id);
    } catch (error) {
      await report('task-retry', error, task.id);
    }
  }
}

async function report(source: string, error: unknown, taskId?: string) {
  await logSystemEvent({ source, level: 'error', message: String(error), meta: { taskId } });
}

export function startMaintenance() {
  if (globalMaint.__v3MaintenanceStarted) return;
  globalMaint.__v3MaintenanceStarted = true;

  function schedule(work: () => Promise<unknown>, source: string) {
    const run = async () => {
      try {
        await work();
      } catch (error) {
        await report(source, error);
      } finally {
        setTimeout(run, 5 * 60_000).unref();
      }
    };
    setTimeout(run, 10_000).unref();
  }
  schedule(async () => {
    if (!(await claimLease('r2-cleanup', 4 * 60_000))) return;
    const deleted = await purgeExpiredVideos();
    await record('cleanup','R2',null,{deleted});
  }, 'r2-cleanup');
  schedule(async () => {
    if (!(await claimLease('monitor', 4 * 60_000))) return;
    await monitor();
  }, 'monitor');
  schedule(reconcile, 'task-retry');
}
