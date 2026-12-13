import { isContentFilterError, isPersonReferenceLimit, possibleDirectorDecline } from '@/lib/ai/creative-review';
import { sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';

const id = z.string().min(1).max(200);
const day = z.string().date().optional();
export const filters = z
  .object({
    uid: id.optional(),
    q: z.string().trim().max(200).default(''),
    model: z.string().max(120).default(''),
    status: z.enum(['', 'pending', 'processing', 'completed', 'failed']).default(''),
    from: day,
    to: day,
    page: z.number().int().min(0).default(0),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to);
export const target = z.object({ kind: z.enum(['session', 'task']), id });
export type Target = z.infer<typeof target>;
export type Entry = Target & {
  email: string | null;
  uid: string | null;
  at: string;
  messages: number;
  tasks: number;
  model: string;
  status: string;
};
export const pageSize = 25;

// A board id is client supplied. Never associate it with another account's messages.
const tasks = sql`select t.id,t.user_id,t.model,t.status,t.error_message,t.prompt,t.options,t.input_image_urls,
 t.task_result,t.media_type,t.cost_credits,s.id sid,t.created_at at time zone 'UTC' ts
 from ai_task t left join v3_creative_session s on s.id=nullif(t.options,'')::jsonb->>'sessionId' and s.user_id=t.user_id
 where t.scene in ('v3-studio','v3-stitch')`;
export function creationList(f: z.infer<typeof filters>) {
  const match = f.q ? '%' + f.q.replace(/[!%_]/g, '!$&') + '%' : '';
  const dates = (field: SQL) => sql`
 ${f.from ? sql`and ${field} >= (${f.from}::date::timestamp at time zone 'Asia/Shanghai')` : sql.empty()}
 ${f.to ? sql`and ${field} < ((${f.to}::date+1)::timestamp at time zone 'Asia/Shanghai')` : sql.empty()}`;
  return sql`with tasks as not materialized (${tasks}),
 boards as (
 select s.id,'session' kind,s.user_id uid,s.updated_at at,s.title,
 (select count(*)::int from v3_creative_message m where m.session_id=s.id and m.user_id is not distinct from s.user_id and m.role in ('user','assistant')) messages
 from v3_creative_session s
 union all
 select id,'task',user_id,ts,'',0 from tasks where sid is null
 ), filtered as (
 select coalesce(sid,id) entry_id,(sid is null) standalone,user_id,
  count(*)::int tasks,max(ts) latest,(array_agg(model order by ts desc))[1] model,
 (array_agg(status order by ts desc))[1] status,
 ${match ? sql`bool_or(prompt ilike ${match} escape '!' or id=${f.q})` : sql`false`} hit
 from tasks where true
 ${f.model ? sql`and model=${f.model}` : sql.empty()}
 ${f.status ? sql`and status=${f.status}` : sql.empty()}
 ${dates(sql`ts`)}
 group by 1,2,3
 ), records as (
 select b.id,b.kind,b.uid,u.email,greatest(b.at,x.latest) at,b.messages,coalesce(x.tasks,0) tasks,x.model,x.status
 from boards b left join "user" u on u.id=b.uid
 left join filtered x on x.entry_id=b.id and x.standalone=(b.kind='task') and x.user_id=b.uid
 where true ${f.uid ? sql`and b.uid=${f.uid}` : sql.empty()}
 and (x.tasks>0 ${f.model || f.status ? sql.empty() : sql`or (b.kind='session' ${dates(sql`b.at`)})`})
 ${
   !match
     ? sql.empty()
     : sql`and (u.email ilike ${match} escape '!' or b.id=${f.q} or b.title ilike ${match} escape '!' or x.hit
 or (b.kind='session' and exists(select 1 from v3_creative_message m where m.session_id=b.id and m.user_id is not distinct from b.uid and m.role in ('user','assistant')
 and exists(select 1 from jsonb_array_elements(m.parts_json) p where p->>'type'='text' and p->>'text' ilike ${match} escape '!'))))`
 }
 ) select * from records order by at desc,kind,id limit ${pageSize + 1} offset ${f.page * pageSize}`;
}

export function creationDetail(v: Target) {
  return sql`with tasks as not materialized (${tasks}), selected as (
 ${
   v.kind === 'task'
     ? sql`select user_id uid,sid,id tid from tasks where id=${v.id}`
     : sql`select user_id uid,id sid,null::text tid from v3_creative_session where id=${v.id}`
 }
 )
 select u.email,r.uid,r.sid,s.title,
 (select json_agg(json_build_object('id',m.id,'role',m.role,'at',m.created_at,'parts',m.parts_json) order by m.created_at,m.id)
 from v3_creative_message m where m.session_id=r.sid and (m.user_id is not distinct from r.uid) and role in ('user','assistant')) messages,
 (select json_agg(json_build_object('id',t.id,'at',t.ts,'model',t.model,'media',t.media_type,'status',t.status,'credits',t.cost_credits,
 'error',t.error_message,'prompt',t.prompt,'opts',nullif(t.options,'')::jsonb,'refs',nullif(t.input_image_urls,'')::jsonb,
 'urls',coalesce(result->'mediaUrls',result->'imageUrls'),'expiry',result->>'expiresAt') order by ts,t.id)
 from tasks t cross join lateral (select nullif(t.task_result,'')::jsonb result) x
 where t.user_id=r.uid and (t.id=r.tid or t.sid=r.sid)) renders
 from selected r left join "user" u on u.id=r.uid left join v3_creative_session s on s.id=r.sid and s.user_id is not distinct from r.uid`;
}

const text = (v: unknown) => (typeof v === 'string' ? v : '');
const object = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
const array = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
function urls(v: unknown) {
  return array(v)
    .map(text)
    .filter((url) => /^https:\/\//i.test(url));
}
export function presentCreation(row: Record<string, unknown>, domain: string) {
  const messages = array(row.messages)
    .map(object)
    .map((m) => {
      const parts = array(m.parts).map(object);
      const body = parts.filter((p) => p.type === 'text').map((p) => text(p.text)).join('\n');
      const filtered = parts.some(p => p.type === 'data-director-review' && p.data === 'content-filter');
      const cards = parts
        .flatMap((p) => array(object(p.output).conceptCards).map(object))
        .map((c) => ({ name: text(c.title), prompt: text(c.prompt), id: text(c.cardId) }));
      return {
        id: text(m.id),
        at: text(m.at),
        role: text(m.role),
        cards,
        body,
        review: m.role !== 'assistant' ? null : filtered ? 'directorFilter'
          : !cards.length && possibleDirectorDecline(body) ? 'possibleDecline' : null,
        refs: urls(parts.filter((p) => p.type === 'file').map((p) => p.url)),
        tools: parts
          .map((p) => text(p.type))
          .filter((k) => k.startsWith('tool-'))
          .map((k) => k.slice(5)),
      };
    });
  const renders = array(row.renders)
    .map(object)
    .map((t) => {
      const opts = object(t.opts);
      const expired = !!t.expiry && Date.parse(text(t.expiry)) <= Date.now();
      return {
        id: text(t.id),
        at: text(t.at),
        model: text(t.model),
        video: t.media === 'video',
        status: text(t.status),
        review: t.status !== 'failed' ? null : isContentFilterError(t.error) ? 'mediaFilter'
          : isPersonReferenceLimit(text(t.error)) ? 'personLimit' : null,
        credits: Number(t.credits),
        prompt: text(t.prompt),
        title: text(opts.title),
        card: text(opts.cardId),
        ratio: text(opts.aspectRatio),
        resolution: text(opts.resolution),
        duration: Number(opts.durationSec) || 0,
        refs: urls(t.refs ?? opts.referenceImageUrls ?? opts.sourceUrls),
        clips: !!opts.sourceUrls,
        urls: expired ? [] : urls(t.urls),
        expired,
        expiry: text(t.expiry),
      };
    });
  return {
    uid: text(row.uid),
    email: text(row.email),
    sid: text(row.sid),
    title: text(row.title),
    messages,
    renders,
    domain: domain.replace(/\/+$/, ''),
  };
}
export type Creation = ReturnType<typeof presentCreation>;
