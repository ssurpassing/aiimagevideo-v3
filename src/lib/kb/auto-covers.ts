import { sql } from 'drizzle-orm';
import { getDb, getRuntimeConfigs } from '@/lib/db';
import { ensureOps } from '@/lib/ops/events';
import { getModelDefinition } from '@/lib/ai/model-catalog';
import { buildKiePayload, extractResultUrlsFromRecord } from '@/lib/ai/media-engine';
import { invalidateSwrPrefix } from '@/lib/cache/server-cache';
import { persistCover } from './covers';

export const dailyCoverLimit = 100;
const model = getModelDefinition('flux-3/klein');
const resolution = '1K';
type Job = { id: string; hash: string; title: string; brief: string; task: string | null };
export function coverPrompt(brief: string) {
  return (
    'Create one polished editorial cover illustration, an immersive full bleed image with a single clear focal point. No text, lettering, logos, watermarks or UI. ' +
    brief.slice(0, 850)
  );
}

// Reserve before the external request. A timeout may still represent a billed job.
export const coverQuotaSQL = sql`select count(*)::int as used from v3_ops_event where kind='kb_cover'
 and at >= date_trunc('day', now() at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai'`;
// A remote reference can remain useful for attribution even if it fails in browsers.
export const missingPreview = sql`p.preview_image_url='' and
  (p.reference_image_url='' or p.reference_image_url like 'https://media.pixexid.com/%')`;

async function reserve(limit: number, requested: string[]) {
  const db = getDb();
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(310059)`);
    // Expire zombie processing jobs (>2h) and stranded reserved rows (>15m)
    await tx.execute(sql`update v3_ops_event set data = data || '{"state":"failed"}'::jsonb
      where kind='kb_cover' and data->>'state'='processing' and at < now() - interval '2 hours'`);
    await tx.execute(sql`update v3_ops_event set data = data || '{"state":"failed"}'::jsonb
      where kind='kb_cover' and data->>'state'='reserved' and at < now() - interval '15 minutes'`);

    const [usage] = await tx.execute(coverQuotaSQL);
    const available = Math.min(limit, dailyCoverLimit - Number(usage.used));
    if (available <= 0) return [];
    const rows =
      await tx.execute(sql`select id,content_hash as hash,title,left(prompt_template,850) as brief
    from v3_kb_playbook p where status='published' and ${
      requested.length
        ? sql`p.preview_image_url='' and p.id in (${sql.join(
            requested.map((id) => sql`${id}`),
            sql`,`,
          )})`
        : missingPreview
    }
    and not exists(
      select 1 from v3_ops_event e
      where e.kind='kb_cover' and e.subject=p.id
        and (
          e.data->>'state' in ('completed','processing','reserved')
          or (e.data->>'state'='failed' and e.at > now() - interval '24 hours')
        )
    )
    order by published_at desc,id limit ${available}`);
    for (const r of rows)
      await tx.execute(sql`insert into v3_ops_event(kind,subject,data)
    values('kb_cover',${r.id},'{"state":"reserved"}'::jsonb)`);
    return rows as unknown as Job[];
  });
}

async function claimPendingJobs(limit = 20): Promise<Job[]> {
  const db = getDb();
  const now = Date.now();
  const leaseUntil = now + 10 * 60_000;
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(310059)`);
    // Expire zombie processing jobs older than 2 hours so they cannot starve the queue
    await tx.execute(sql`update v3_ops_event set data = data || '{"state":"failed"}'::jsonb
      where kind='kb_cover' and data->>'state'='processing' and at < now() - interval '2 hours'`);

    const rows = await tx.execute(sql`select e.id as event_id, p.id, p.content_hash as hash, e.data->>'task' as task
      from v3_ops_event e
      join v3_kb_playbook p on p.id=e.subject
      where e.kind='kb_cover'
        and e.data->>'state'='processing'
        and p.preview_image_url=''
        and p.status='published'
        and e.at < now() - interval '5 minutes'
        and e.at >= now() - interval '2 hours'
        and coalesce((e.data->>'leaseUntil')::bigint, 0) < ${now}
      order by e.at asc
      limit ${limit}`);

    for (const r of rows) {
      await tx.execute(sql`update v3_ops_event
        set data = data || ${JSON.stringify({ leaseUntil })}::jsonb
        where id = ${r.event_id}`);
    }
    return rows as unknown as Job[];
  });
}

async function mark(id: string, state: string, task?: string) {
  await getDb().execute(sql`update v3_ops_event set data=${JSON.stringify({ state, task })}::jsonb
  where id = (select id from v3_ops_event where kind='kb_cover' and subject=${id} order by at desc limit 1)`);
}

export async function runAutoCovers(limit = dailyCoverLimit, briefs: Record<string, string> = {}) {
  await ensureOps();
  const db = getDb();
  const config = await getRuntimeConfigs();
  const key = config.kie_api_key || process.env.KIE_API_KEY;
  if (!key || !config.r2_domain || model.id !== 'flux-3/klein' || model.kieRates?.[resolution] !== 1.6)
    throw new Error('Cover settings unavailable');
  const headers = { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
  const pending = await claimPendingJobs(20);
  const stats = { submitted: 0, completed: 0, failed: 0, pending: 0 };
  async function processOne(job: Job) {
    let task = job.task;
    try {
      if (!task) {
        const prompt = coverPrompt(briefs[job.id] || job.title + '\n' + job.brief);
        const { endpoint, body } = buildKiePayload(
          model,
          { userId: 'kb', model: model.id, prompt, aspectRatio: '4:3', resolution },
          [],
        );
        const res = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(25000),
        });
        const json = await res.json();
        task = json.data?.taskId || json.data?.task_id;
        if (!res.ok || !task) throw Error('No task');
        await mark(job.id, 'processing', task);
      }
      for (let i = 0; i < 28; i++) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        const res = await fetch(
          'https://api.kie.ai/api/v1/jobs/recordInfo?taskId=' + encodeURIComponent(task),
          { headers, cache: 'no-store', signal: AbortSignal.timeout(12000) },
        );
        if (!res.ok) continue;
        const { data } = await res.json();
        if (!data) continue;
        if (['fail', 'failed'].includes(data.state)) {
          await mark(job.id, 'failed', task);
          stats.failed++;
          return;
        }
        const [url] = extractResultUrlsFromRecord(data);
        if (!url) continue;
        const cover = await persistCover(url, job.hash, 'ai');
        await db.execute(sql`update v3_kb_playbook set preview_image_url=${cover},updated_at=now()
        where id=${job.id} and preview_image_url='' and status='published'`);
        await mark(job.id, 'completed', task);
        stats.completed++;
        return;
      }
      stats.pending++;
    } catch {
      if (task) {
        stats.pending++;
        return;
      }
      await mark(job.id, 'failed');
      stats.failed++;
    }
  }
  // Reserve each small batch immediately before submission, so a restart cannot strand the whole queue.
  const deadline = Date.now() + 460000;
  const jobs = pending as unknown as Job[];
  while (Date.now() < deadline) {
    const batch = jobs.length
      ? jobs.splice(0, 4)
      : await reserve(Math.min(4, limit - stats.submitted), Object.keys(briefs));
    if (!batch.length) break;
    stats.submitted += batch.filter((job) => !job.task).length;
    await Promise.all(batch.map(processOne));
  }
  if (stats.completed) invalidateSwrPrefix('kb:');
  return stats;
}
