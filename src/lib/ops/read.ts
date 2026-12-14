import { briefQuery } from './briefs';
import { insights } from './insights';
import { loginHistory, receipts } from './directory';
import { sql } from 'drizzle-orm';
import { getDb, getRuntimeConfigs } from '@/lib/db';
import { MODEL_CATALOG } from '@/lib/ai/model-catalog';
import { metrics, refundReceipt } from './metrics';
import { windowFor } from './range';
import { excluded } from './events';

export const serviceSQL = sql`with calls as (
 select subject service,at,(data->>'ok')::boolean ok,(data->>'ms')::numeric ms from v3_ops_event
   where kind='service' and at>now()-interval '24 hours'
 union all select 'LLM',created_at,status='ok',latency_ms from v3_llm_usage where created_at>now()-interval '24 hours'
 union all select case when provider='ffmpeg' then 'FFmpeg' else 'Kie · '||media_type end,
   coalesce(completed_at,updated_at),status='completed',extract(epoch from completed_at-created_at)*1000 from ai_task
   where scene in ('v3-studio','v3-stitch') and status in ('completed','failed') and coalesce(completed_at,updated_at)>now()-interval '24 hours'
 union all select 'FFmpeg',created_at,false,null from v3_system_event where source='api-videos-stitch' and level='error' and created_at>now()-interval '24 hours'
) select service,count(*) total,count(*) filter(where ok) done,max(at) at,
  round(percentile_cont(.95) within group(order by ms)) p95,
  round(avg(ms)) ms from calls group by service order by service`;

export async function readOps(p: URLSearchParams) {
  const db = getDb();
  const internal = p.get('internal') === '1';
  const mode = p.get('mode');
  const id = (p.get('id') || '').slice(0, 128);
  const range = windowFor(p);
  const begin = new Date(range.start).toISOString(),
    end = new Date(range.end).toISOString();
  if (mode === 'user') {
    if (!id) throw new RangeError('missing user id');
    const [person] = await db.execute(sql`select id,name,email,created_at at time zone 'UTC' joined,
     greatest((select max(at) from v3_ops_event where actor=u.id and kind in ('active','view','direct','plan','remix','download','frame')),
       (select max(at) from (${loginHistory}) l where user_id=u.id),
       (select max(created_at) at time zone 'UTC' from ai_task where user_id=u.id)) seen,
     (select coalesce(sum(usd),0) from (${receipts}) r where user_id=u.id) revenue,
     (select coalesce(sum(cost_credits),0) from ai_task where user_id=u.id and status='completed') credits,
     (select plan_name from subscription where user_id=u.id and status='active' order by created_at desc limit 1) plan,
     (select max(current_period_end) from subscription where user_id=u.id and status='active') expires,
     exists(select 1 from config where name='ops_suspend_'||u.id and value='1') suspended,
     exists(select 1 from v3_ops_control where key='test:'||u.id and value='true') test,
     (select value from v3_ops_control where key='note:'||u.id) note
     from "user" u where id=${id}`);
    if (!person) throw new RangeError();
    const timeline = await db.execute(sql`select * from (
     select at,kind,subject from v3_ops_event where actor=${id} and kind in ('view','download','remix','direct','plan','frame')
     union all select created_at at time zone 'UTC', status, model from ai_task where user_id=${id}
     union all select created_at at time zone 'UTC',transaction_scene,credits::text from credit where user_id=${id}
     union all select coalesce(paid_at, created_at) at time zone 'UTC','payment',order_no from "order" where user_id=${id} and status='paid'
     ) f order by at desc limit 100`);
    const grants =
      await db.execute(sql`select transaction_scene kind, remaining_credits credits,expires_at expires from credit
     where user_id=${id} and remaining_credits>0 and status='active' and (expires_at is null or expires_at>now()) order by expires_at`);
    const models = await db.execute(
      sql`select model,count(*) total,count(*) filter(where status='completed') done from ai_task where user_id=${id} group by model order by total desc`,
    );
    const logins = await db.execute(sql`select at,method,device,country from (${loginHistory}) l where user_id=${id} order by at desc limit 20`);
    const orders = await db.execute(sql`select at,reference,usd,kind from (${receipts}) r where user_id=${id} order by at desc limit 50`);
    const ledger = await db.execute(sql`select created_at at time zone 'UTC' as at,transaction_scene kind,credits from credit where user_id=${id} order by created_at desc limit 50`);
    return { person, timeline, grants, models, logins, orders, ledger };
  }
  if (mode === 'queue') {
    const q = (p.get('q') || '').trim().slice(0, 100),
      status = p.get('status') || '',
      model = p.get('model') || '';
    const page = Math.min(5000, Math.max(0, Math.floor(Number(p.get('page')) || 0)));
    const tasks =
      await db.execute(sql`select t.id,t.user_id uid,t.model,t.task_id provider,t.status,t.created_at at time zone 'UTC' at,t.cost_credits credits,t.credit_id debit,
     u.email, left(regexp_replace(t.error_message,'https?://[^ ]+','[URL]','g'),180) reason,
     round(extract(epoch from (case when t.status='completed' then coalesce(t.completed_at, t.updated_at) at time zone 'UTC' when t.status='failed' then t.updated_at at time zone 'UTC' else now() end)-(t.created_at at time zone 'UTC'))) seconds,
     (select max(at) from v3_ops_event where kind='callback' and subject=t.id) callback,
     ${refundReceipt} refunded
     from ai_task t join "user" u on t.user_id=u.id where scene in ('v3-studio','v3-stitch')
     and t.created_at at time zone 'UTC'>=${begin}::timestamptz and t.created_at at time zone 'UTC'<${end}::timestamptz
     and (${internal} or t.user_id not in (${excluded}))
     and (${status}='' or t.status=${status}) and (${model}='' or t.model=${model})
     and (${q}='' or u.email ilike ${'%' + q + '%'} or t.id=${q} or t.user_id=${q} or t.task_id=${q})
     order by t.created_at desc limit 51 offset ${page * 50}`);
    return { tasks };
  }
  const controls = await db.execute(
    sql`select key,value,changed from v3_ops_control where key in ('machine','alerts','inventory','balance','costs','gsc','ga4')`,
  );
  const state = Object.fromEntries(controls.map((c) => [String(c.key), c.value]));
  const common = {
    state,
    now: Date.now(),
    notifications: !!(process.env.OPS_TELEGRAM_TOKEN && process.env.OPS_TELEGRAM_CHAT_ID),
  };
  if (mode === 'health' || mode === 'storage' || mode === 'audit' || mode === 'reports') {
    const kinds =
      mode === 'audit'
        ? ['audit']
        : mode === 'reports'
          ? ['daily']
          : mode === 'storage'
            ? ['cleanup']
            : ['alert', 'resolved', 'deliveryError'];
    const history = await db.execute(sql`select at,kind,subject,data,actor from v3_ops_event
     where kind in (${sql.join(
       kinds.map((k) => sql`${k}`),
       sql`,`,
     )}) and at>=${begin}::timestamptz and at<${end}::timestamptz order by at desc limit 120`);
    if (mode === 'reports') {
      const reports = await db.execute(
        sql`select title,summary_md body,created_at at from v3_ai_ops_report order by created_at desc limit 14`,
      );
      return { ...common, history, reports, ...await insights() };
    }
    if (mode === 'audit') return { ...common, history };
    if (mode === 'storage') {
      const [cleanup] = await db.execute(
        sql`select sum((data->>'deleted')::int) deleted,max(at) at from v3_ops_event where kind='cleanup' and at>now()-interval '24 hours'`,
      );
      const [storage] = await db.execute(
        sql`select count(*) errors from v3_system_event where source in ('r2-mirror','r2-cleanup') and created_at>now()-interval '24 hours'`,
      );
      return { ...common, history, cleanup, storage };
    }
    const samples =
      await db.execute(sql`select floor((extract(epoch from at)+28800)/${range.bucket}::int)*${range.bucket}::int-28800 slot,
      round(avg((data->>'ram')::numeric)) ram,round(avg((data->>'cpu')::numeric)) cpu,
      round(avg((data->>'disk')::numeric)) disk,max((data->>'dbms')::int) dbms
      from v3_ops_event where kind='sample' and at>=${begin}::timestamptz and at<${end}::timestamptz group by 1 order by 1`);
    const runs = await db.execute(
      sql`select started_at at,status,playbooks_added added from v3_kb_harvest_run order by started_at desc limit 6`,
    );
    return { ...common, range, history, samples, runs, services: await db.execute(serviceSQL) };
  }
  const summary = await metrics(range, internal);
  const cfg = await getRuntimeConfigs();
  const catalog = MODEL_CATALOG.map((m) => ({
    id: m.id,
    name: m.name,
    media: m.mediaType,
    base: m.defaultCredits,
    paused: cfg['ops_pause_' + m.id] === '1',
    featured: cfg['ops_feature_' + m.id] === '1',
  }));
  const recent =
    await db.execute(sql`select created_at at time zone 'UTC' at,model,status,cost_credits credits,id from ai_task where scene in ('v3-studio','v3-stitch')
   and created_at at time zone 'UTC'>=${begin}::timestamptz and created_at at time zone 'UTC'<${end}::timestamptz and (${internal} or user_id not in (${excluded})) order by created_at desc limit 8`);
  if (mode === 'seo') {
    const [research] = await db.execute(sql`select value from v3_ops_control where key='research'`);
    state.research = research?.value;
    const [run] = await db.execute(sql`select value from v3_ops_control where key='editorialRun'`);
    state.editorialRun = run?.value;
    summary.reviews = await db.execute(sql`select value->>'key' id, value->>'title' title,
      value->>'href' href, value->>'status' status, value->>'reason' reason, value->>'model' model,
      (value->>'at')::bigint::float8 at from v3_ops_control where key like 'editor:%'
      order by changed desc limit 100`);
    summary.briefs = await db.execute(briefQuery(range, internal));
    const entries = await db.execute(briefQuery(range, internal, 'view'));
    const researchData = research?.value as import('./research').Research | undefined;
    summary.entries = entries.filter(r => researchData?.drafts.some(d => d.target === r.subject));
    summary.savedIdeas = await db.execute(sql`select distinct elem->>'url' url from v3_ops_control c,
      jsonb_array_elements(c.value->'ideas') elem where c.key='research' and exists (
        select 1 from v3_kb_playbook p where p.source_url=elem->>'url' or
        (p.id like 'research-%' and p.prompt_template=elem->>'prompt'))`);
  }
  return { ...common, range, summary, catalog, recent };
}
