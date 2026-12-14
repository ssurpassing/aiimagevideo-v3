import { sql } from 'drizzle-orm';
import { excluded } from './events';
import type { OpsWindow } from './range';

// Session entry, then account outcomes once per account in the reporting window.
export function briefQuery(range: Pick<OpsWindow, 'start' | 'end'>, internal = false, entry: 'briefOpen' | 'view' = 'briefOpen') {
  return sql`with bounds as (
    select ${new Date(range.start).toISOString()}::timestamptz a,
           ${new Date(range.end).toISOString()}::timestamptz b
  ), events as (
    select id,at,actor,subject,kind,data->>'visitor' visitor from v3_ops_event,bounds
    where at>=a and at<b and data ? 'visitor'
      and kind in ('briefOpen','referenceUpload','view','direct','plan')
  ), entries as (
    select distinct on (visitor) visitor,subject,at from events
    where kind=${entry} order by visitor,at,id
  ), visits as (
    select f.visitor,f.subject,f.at,
      (array_agg(e.actor order by e.at,e.id) filter(where e.actor is not null))[1] uid,
      bool_or(e.kind='referenceUpload') uploaded,
      bool_or(e.kind in ('plan','direct')) submitted
    from entries f join events e on f.visitor=e.visitor and e.at>=f.at
    group by f.visitor,f.subject,f.at
  ), ranked as (
    select *,row_number() over(partition by uid order by at,visitor) n from visits
    where ${internal} or uid is null or uid not in (${excluded})
  )
  select subject,count(*)::int visit,
    count(*) filter(where uploaded)::int uploads,
    count(*) filter(where submitted)::int intent,
    count(*) filter(where n=1 and exists(
      select 1 from ai_task t where t.user_id=r.uid and t.scene='v3-studio'
      and t.status='completed' and t.created_at>=r.at at time zone 'UTC'
      and coalesce(t.completed_at,t.updated_at,t.created_at)<b at time zone 'UTC'))::int renders,
    count(*) filter(where n=1 and (
      select min(coalesce(paid_at,created_at)) from "order" o
      where o.user_id=r.uid and status='paid' and left(order_no,6)='v3ord_'
      and coalesce(paid_at,created_at)<b at time zone 'UTC'
    ) >= r.at at time zone 'UTC')::int newbuyers
  from ranked r,bounds group by subject order by visit desc,subject`;
}
