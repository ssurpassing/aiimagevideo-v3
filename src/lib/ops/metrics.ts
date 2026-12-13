import { sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { excluded } from './events';
import type { OpsWindow } from './range';

// Both generations of refund receipts refer to the task aliased as t.
export const refundReceipt = sql`exists(select 1 from credit c
  where c.user_id=t.user_id and c.transaction_scene='refund' and c.credits=t.cost_credits
  and (c.transaction_no='v3refund_'||t.id or right(c.description,10)='('||left(t.id,8)||')'))`;

export const billingTotals = sql`select
  (select count(*)::int from "order") orders,
  (select count(*)::int from credit) ledger,
  (select count(*)::int from v3_creative_session) boards,
  (select count(*)::int from v3_creative_message) messages,
  count(*)::int subscriptions, count(distinct user_id)::int paying,
  coalesce(round(sum(case when interval='year' then amount/12.0 else amount end)),0)::bigint mrr
  from subscription where status='active'`;

export function metricsQuery(range: OpsWindow, internal: boolean) {
  const { start, end, previous, previousEnd, bucket } = range;
  const iso = (n: number) => new Date(n).toISOString();
  return sql`with bounds as (select ${iso(start)}::timestamptz a,${iso(end)}::timestamptz b,
    ${iso(previous)}::timestamptz c,${iso(previousEnd)}::timestamptz d, ${bucket}::int step),
  ignored as (select * from (${excluded}) i where not ${internal}),
  people as (select id,created_at at time zone 'UTC' registered from "user" where id not in (select user_id from ignored)),
  tasks as (select t.*, t.created_at at time zone 'UTC' ts from ai_task t join people p on p.id=t.user_id,bounds
    where scene in ('v3-studio','v3-stitch') and t.created_at >= c at time zone 'UTC' and t.created_at < b at time zone 'UTC'),
  events as (select e.* from v3_ops_event e,bounds where at>=least(c,now()-interval '30 days') and at<=now()
    and (actor is null or actor not in (select user_id from ignored)) and kind in ('view','active','direct','plan','remix','download','search','notFound')),
  payments as (
    select o.user_id, coalesce(o.paid_at, o.created_at) at time zone 'UTC' ts, coalesce(o.payment_amount,o.amount)/100.0 usd,
      case when payment_type='one-time' then 'packs' else 'subscriptions' end kind
      from "order" o join people p on p.id=o.user_id where o.status='paid' and left(order_no,6)='v3ord_' and lower(currency)='usd'
    union all select c.user_id,c.created_at at time zone 'UTC',
      coalesce(nullif(c.metadata,'')::jsonb->>'paidCents',s.amount::text)::numeric/100,'renewals'
      from credit c join people p on p.id=c.user_id join subscription s on s.subscription_no=c.subscription_no
      where c.transaction_scene='renewal' and c.transaction_type='grant' and lower(s.currency)='usd'),
  purchases as (select user_id,ts,row_number() over (partition by user_id order by ts) n from payments),
  sources as (select coalesce(nullif(data->>'ref',''),'—') subject,
      case when data->>'mobile'='true' then 'mobile' else 'desktop' end kind,count(*) total,count(distinct data->>'visitor') visit
      from events,bounds where kind='view' and at>=a and at<b group by 1,2 order by total desc limit 30),
  reasons as (select model,left(regexp_replace(error_message,'https?://[^ ]+','[URL]','g'),100) reason,count(*) total
      from tasks,bounds where status='failed' and ts>=a group by 1,2 order by total desc limit 20),
  facts as (
    select registered ts,id uid,'signup' kind,0::numeric usd,0 cr from people
    union all select ts,user_id,kind,usd,0 from payments
    union all select ts,user_id,case when status='completed' then media_type when status='failed' then 'failed' else 'pending' end,
      0,case when status='completed' then cost_credits else 0 end from tasks where provider='kie'
    union all select at,actor,'activity',0,0 from events where kind in ('view','active','direct','plan','remix','download')
    union all select created_at,user_id,'llm',estimated_cost_usd,0 from v3_llm_usage,bounds
      where created_at >= c and (user_id is null or user_id not in (select user_id from ignored)) and route='/api/chat'),
  stats as (
    select case when ts>=a then 'current' else 'previous' end period,
      case when grouping(slot)=1 then null else slot end slot,
      count(distinct uid) filter(where kind not in ('signup','renewals')) users,
      count(*) filter(where kind='signup') signups,
      count(*) filter(where kind='image') images,count(*) filter(where kind='video') videos,
      count(*) filter(where kind='failed') failed,count(*) filter(where kind='pending') pending,
      count(distinct uid) filter(where kind in ('subscriptions','packs','renewals')) payers,
      coalesce(sum(usd) filter(where kind='packs'),0) packs,
      coalesce(sum(usd) filter(where kind='subscriptions'),0) subscriptions,
      coalesce(sum(usd) filter(where kind='renewals'),0) renewals,
      coalesce(sum(usd) filter(where kind='llm'),0) llm,
      coalesce(sum(usd) filter(where kind<>'llm'),0) revenue, sum(cr) credits
    from (select f.*,a, floor((extract(epoch from ts)+28800)/step)*step-28800 slot
      from facts f,bounds where ts>=a and ts<b or ts>=c and ts<d) z
    group by grouping sets ((case when ts>=a then 'current' else 'previous' end),
      (case when ts>=a then 'current' else 'previous' end,slot))),
  models as (select model,media_type media,count(*) total,count(*) filter(where status='completed') done,
    count(*) filter(where status='failed') failed,count(*) filter(where status in ('pending','processing')) pending,
    count(distinct user_id) users, sum(cost_credits) filter(where status='completed') credits,
    sum(cost_credits) filter(where status='failed' and ${refundReceipt}) returned,
    round(avg(extract(epoch from completed_at-created_at)) filter(where status='completed'),1) seconds,
    round((percentile_cont(0.95) within group(order by extract(epoch from completed_at-created_at)) filter(where status='completed'))::numeric,1) p95
    from tasks t,bounds where ts>=a group by model,media_type order by total desc),
  activity as (select actor uid,at ts from events where actor is not null and kind in ('view','active','direct','plan','remix','download')
    union all select user_id,created_at at time zone 'UTC' from ai_task,bounds where scene like 'v3-%' and created_at at time zone 'UTC'>=least(a,now()-interval '30 days') and user_id not in (select user_id from ignored)
    union all select user_id,created_at from v3_llm_usage,bounds where route='/api/chat' and created_at>=least(a,now()-interval '30 days') and user_id not in (select user_id from ignored)),
  retention as (select days,count(*) eligible,count(*) filter(where exists(
    select 1 from activity x where x.uid=p.id and (x.ts at time zone 'Asia/Shanghai')::date=(registered at time zone 'Asia/Shanghai')::date+days)) retained
    from people p,bounds,unnest(array[1,7,30]) days where registered>=a and registered<b and
    (registered at time zone 'Asia/Shanghai')::date+days < (now() at time zone 'Asia/Shanghai')::date group by days order by days),
  features as (select name,count(*) total,count(distinct uid) users,count(distinct uid) filter(where exists(
      select 1 from payments p where p.user_id=f.uid and p.ts>f.ts and p.ts<b and p.kind<>'renewals')) payers
    from (select kind name,actor uid,at ts from events where kind in ('direct','plan','remix','download')
      union all select 'ref',user_id,ts from tasks where input_image_urls is not null
      union all select 'i2v',user_id,ts from tasks where media_type='video' and input_image_urls is not null
      union all select 'stitch',user_id,ts from tasks where model='ffmpeg-stitch' and status='completed'
      union all select 'frame',actor,at from v3_ops_event where kind='frame' and actor not in (select user_id from ignored)) f,bounds
      where f.ts>=a and f.ts<b group by name order by total desc),
  visits as (select data->>'visitor' visitor, max(actor) uid,min(at) entered,
      min(at) filter(where kind='view' and subject='/studio') studio,
      min(at) filter(where kind in ('plan','direct')) intent
      from events,bounds where at>=a and at<b and data ? 'visitor'
      group by data->>'visitor'),
  journey as (select v.*, (select min(ts) from tasks t where t.user_id=v.uid and t.status='completed' and t.provider='kie' and t.ts>=v.intent) rendered
    from visits v),
  checkout as (select j.*, (select min(at) from events e where e.actor=j.uid and kind='view' and subject='/pricing' and e.at>=j.rendered and at<b) priced from journey j,bounds),
  content as (select subject,count(*) total,count(distinct actor) users,
    count(*) filter(where kind='remix') remixes,
    count(distinct actor) filter(where kind='remix' and exists(select 1 from tasks t where t.user_id=e.actor and t.ts>=e.at and t.status='completed')) renders,
    count(distinct actor) filter(where kind='remix' and exists(select 1 from payments p where p.user_id=e.actor and p.ts>e.at and p.ts<b and p.kind<>'renewals')) payers
    from (select kind,actor,at,case when kind='remix' then subject else substring(subject from 12) end subject from events
      where kind='remix' or (kind='view' and subject like '/playbooks/%')) e,bounds
    where at>=a and at<b group by subject order by total desc limit 50),
  pages as (select kind,subject,count(*) total,count(*) filter(where data->>'empty'='true') empty
    from events,bounds where at>=a and at<b and kind in ('view','search','notFound') group by kind,subject order by total desc limit 150),
  plans as (select plan_name plan,count(*) total,sum(coalesce(payment_amount,amount))/100.0 revenue from "order",bounds
    where status='paid' and coalesce(paid_at,created_at) at time zone 'UTC'>=a and coalesce(paid_at,created_at) at time zone 'UTC'<b and left(order_no,6)='v3ord_' and user_id not in (select user_id from ignored) group by plan_name),
  sizes as (select model,
    (case when left(btrim(coalesce(options,'')),1)='{' then options::jsonb else '{}'::jsonb end)->>'resolution' resolution,
    (case when left(btrim(coalesce(options,'')),1)='{' then options::jsonb else '{}'::jsonb end)->>'durationSec' duration,
    count(*) total
    from tasks,bounds where ts>=a group by 1,2,3 order by total desc limit 60)
  select
    (select json_agg(s order by slot) from stats s) stats,
    (select json_agg(m) from models m) models,
    (select json_agg(m) from sizes m) sizes,
    (select json_agg(m) from sources m) sources,
    (select json_agg(m) from reasons m) reasons,
    (select count(distinct user_id) from purchases,bounds where ts>=a and ts<b and n=1) firstpay,
    (select count(distinct user_id) from purchases,bounds where ts>=a and ts<b and n>1) repeatpay,
    (select json_agg(m) from features m) features,
    (select json_agg(m) from retention m) retention,
    (select json_agg(m) from content m) content,
    (select json_agg(m) from pages m) pages,
    (select json_agg(m) from plans m) plans,
    (select json_build_array(count(*),count(*) filter(where studio is not null),
        count(*) filter(where studio<=intent),count(*) filter(where studio<=intent and rendered is not null),
        count(*) filter(where studio<=intent and priced is not null),
        count(*) filter(where studio<=intent and exists(select 1 from payments p where p.user_id=j.uid and p.ts>=priced and p.ts<b and kind<>'renewals')))
      from checkout j,bounds) funnel,
    (select count(distinct uid) from activity where ts>now()-interval '5 minutes') online,
    (select count(distinct uid) from activity where ts>now()-interval '24 hours') dau,
    (select count(distinct uid) from activity where ts>now()-interval '7 days') wau,
    (select count(distinct uid) from activity where ts>now()-interval '30 days') mau,
    (select count(*) from subscription,bounds where canceled_at at time zone 'UTC'>=a and canceled_at at time zone 'UTC'<b and user_id not in (select user_id from ignored)) cancellations,
    (select coalesce(sum(case when interval='year' then amount/12.0 else amount end),0)/100 from subscription
      where status='active' and lower(currency)='usd' and user_id not in (select user_id from ignored)) mrr,
    (select coalesce(sum(remaining_credits),0) from credit where transaction_type='grant' and status='active'
      and (expires_at is null or expires_at>now()) and user_id not in (select user_id from ignored)) outstanding,
    (select min(at) from v3_ops_event where kind='view') tracking`;
}

export async function metrics(range: OpsWindow, internal: boolean) {
  const [row] = await getDb().execute(metricsQuery(range, internal));
  return row;
}
