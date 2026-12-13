import { sql } from 'drizzle-orm';

// Existing sessions predate the login hook. Never expose tokens, session IDs or raw client headers.
export const loginHistory = sql`
 select actor user_id, at, subject method, data->>'device' device, data->>'country' country
 from v3_ops_event where kind='login'
 union all
 select user_id, created_at at time zone 'UTC', null,
 case when user_agent is null then null when user_agent ~* 'android|mobile|ipad' then 'mobile' else 'desktop' end,null
 from "session" s where not exists (
 select 1 from v3_ops_event where kind='login' and actor=s.user_id and data->>'sid'=s.id)`;

export const receipts = sql`
 select user_id,coalesce(paid_at,created_at) at time zone 'UTC' at,order_no reference,
 coalesce(payment_amount,amount)/100.0 usd,payment_type kind
 from "order" where status='paid' and lower(currency)='usd'
 union all
 select c.user_id,c.created_at at time zone 'UTC',c.subscription_no,
 coalesce(nullif(c.metadata,'')::jsonb->>'paidCents',s.amount::text)::numeric/100,'renewal'
 from credit c join subscription s on s.subscription_no=c.subscription_no
 where c.transaction_scene='renewal' and c.transaction_type='grant' and lower(s.currency)='usd'
 and not exists(select 1 from "order" o where o.order_no=c.order_no and o.status='paid')`;

export function directoryQuery(p: URLSearchParams) {
  const limit = [20, 50, 100].includes(Number(p.get('limit'))) ? Number(p.get('limit')) : 50;
  const page = Math.min(1000000, Math.max(1, Math.floor(Number(p.get('page')) || 1)));
  const q = (p.get('q') || '').trim().slice(0, 150);
  const tier = p.get('tier'),
    provider = p.get('provider');
  const today = sql`date_trunc('day',now() at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai'`;
  const activity =
    new Map([
      ['recent', sql`recent`],
      ['valid', sql`sessions>0`],
      ['today', sql`login >= ${today}`],
      ['week', sql`login>=now()-interval '7 days'`],
      ['missing', sql`login is null`],
    ]).get(p.get('activity') || '') ?? sql`true`;
  const sort =
    new Map([
      ['old', sql`joined asc`],
      ['login', sql`login desc nulls last`],
      ['seen', sql`seen desc nulls last`],
      ['paid', sql`paid desc`],
      ['tasks', sql`tasks desc`],
      ['balance', sql`balance desc`],
    ]).get(p.get('sort') || '') ?? sql`joined desc`;
  return sql`with logins as (${loginHistory}), payments as (${receipts}),
 directory as (
 select u.id,u.email,u.name,u.email_verified verified,u.created_at at time zone 'UTC' joined,
 exists(select 1 from user_role ur join role r on r.id=ur.role_id where ur.user_id=u.id
 and r.name in ('admin','super_admin') and (r.status is null or r.status='active') and (ur.expires_at is null or ur.expires_at>now())) as "isAdmin",
 a.providers,l.login,l.method,coalesce(l.frequency,0) frequency,coalesce(s.sessions,0) sessions,
 greatest(l.login,e.active,t.last_task) seen,e.source,e.country,
 coalesce(b.balance,0) balance,coalesce(t.tasks,0) tasks,coalesce(p.paid,0) paid,
 m.plan_name plan,m.amount,m.interval,
 case when m.user_id is not null then 'member' when p.pack then 'pack' else 'free' end tier
 from "user" u
 left join (select user_id,string_agg(distinct provider_id,',' order by provider_id) providers from account group by user_id) a on a.user_id=u.id
 left join (select user_id,max(at) login,(array_agg(method order by at desc))[1] method,
 count(*) filter(where at>=now()-interval '30 days') frequency from logins group by user_id) l on l.user_id=u.id
 left join (select user_id,count(*) sessions from "session" where expires_at>now() group by user_id) s on s.user_id=u.id
 left join (select actor,max(at) filter(where kind<>'registration') active,
 max(nullif(subject,'')) filter(where kind='registration') source,
 max(data->>'country') filter(where kind='registration') country from v3_ops_event
 where actor is not null and kind in ('registration','active','view','direct','plan','remix','download','frame') group by actor) e on e.actor=u.id
 left join (select user_id,sum(remaining_credits) balance from credit where status='active' and transaction_type='grant'
 and remaining_credits>0 and (expires_at is null or expires_at>now()) group by user_id) b on b.user_id=u.id
 left join (select user_id,count(*) tasks,max(created_at) at time zone 'UTC' last_task from ai_task group by user_id) t on t.user_id=u.id
 left join (select user_id,sum(usd) paid,bool_or(kind='one-time') pack from payments group by user_id) p on p.user_id=u.id
 left join (select distinct on (user_id) user_id,plan_name,amount,interval from subscription
 where status='active' and (current_period_end is null or current_period_end>now()) order by user_id,created_at desc) m on m.user_id=u.id
 where ${q ? sql`(u.id=${q} or strpos(lower(u.email),lower(${q}))>0 or strpos(lower(u.name),lower(${q}))>0)` : sql`true`}
 ), marked as (select *,coalesce(seen>=now()-interval '5 minutes',false) recent from directory),
 filtered as (select * from marked where ${activity}
 and ${tier ? sql`tier=${tier}` : sql`true`}
 and ${provider ? sql`${provider}=any(string_to_array(providers,','))` : sql`true`}),
 paged as (select * from filtered order by ${sort},id
 ${p.get('export') === 'csv' ? sql`` : sql`limit ${limit} offset ${(page - 1) * limit}`})
 select count(*)::int total,count(*) filter(where recent)::int recent,
 count(*) filter(where login>=${today})::int today,count(*) filter(where sessions>0)::int valid,
 coalesce((select jsonb_agg(to_jsonb(paged) order by ${sort},id) from paged),'[]') users from filtered`;
}

export function directoryCsv(rows: Record<string, unknown>[]) {
  const fields = [
    'id',
    'name',
    'email',
    'verified',
    'isAdmin',
    'tier',
    'plan',
    'providers',
    'joined',
    'source',
    'country',
    'login',
    'method',
    'frequency',
    'sessions',
    'seen',
    'balance',
    'paid',
    'tasks',
  ];
  function cell(value: unknown) {
    const v = String(value ?? '').replaceAll('\u0000', '');
    return '"' + (/^[\s\u0000-\u001f]*[=+@|-]|^[\t\r]/.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"';
  }
  return (
    '\ufeff' +
    [
      fields
        .map((f) => (f === 'frequency' ? 'logins_30d' : f === 'paid' ? 'recorded_usd' : f))
        .join(','),
      ...rows.map((row) => fields.map((f) => cell(row[f])).join(',')),
    ].join('\r\n')
  );
}
