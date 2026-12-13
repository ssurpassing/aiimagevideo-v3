import { monitor } from './ops/monitor';
import { record } from './ops/events';
import { and, asc, eq, inArray, lt } from 'drizzle-orm';
import { getDb } from './db';
import { aiTask } from './db/schema';
import { pollMediaTask } from './ai/media-engine';
import { purgeExpiredVideos } from './storage/r2';
import { logSystemEvent } from './telemetry';

async function reconcile() {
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
    const deleted = await purgeExpiredVideos();
    await record('cleanup','R2',null,{deleted});
  }, 'r2-cleanup');
  schedule(monitor, 'monitor');
  schedule(reconcile, 'task-retry');
}
