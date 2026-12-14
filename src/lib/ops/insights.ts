import { briefQuery } from './briefs';
import { sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { excluded } from './events';

// Only counts and fixed categories leave Postgres. Each active creator belongs to one segment.
export const personaSQL = sql`with tasks as (
 select user_id, count(*) filter(where status='completed' and media_type='image') images,
 count(*) filter(where status='completed' and media_type='video') videos,
 count(*) filter(where status='failed') failures,
 count(distinct date(created_at+interval '8 hours')) filter(where status='completed') days
 from ai_task where scene in ('v3-studio','v3-stitch') and created_at>now()-interval '30 days' group by user_id
), chats as (
 select distinct user_id from v3_creative_message where role='user' and created_at>now()-interval '30 days'
), people as (
 select coalesce(t.user_id,c.user_id) uid,coalesce(images,0) images,coalesce(videos,0) videos,
 coalesce(failures,0) failures,coalesce(days,0) days,t.user_id is not null attempted
 from tasks t full join chats c using(user_id)
), segments as (
 select *,case when not attempted then 'segChat' when images+videos=0 then 'segPending'
 when videos=0 then 'segImage' when images=0 then 'segVideo' else 'segMixed' end segment,
 exists(select 1 from "order" where user_id=uid and status='paid') or
 exists(select 1 from subscription where user_id=uid and status='active') paid
 from people where uid is not null and uid not in (${excluded})
) select segment,count(*)::int users,count(*) filter(where days>=2)::int repeat,
 count(*) filter(where paid)::int buyers,sum(images)::int images,sum(videos)::int videos,sum(failures)::int failed
 from segments group by segment order by users desc`;

export const intentSQL = sql`with messages as (
 select user_id,lower(left(part->>'text',1200)) body
 from v3_creative_message m cross join lateral jsonb_array_elements(case when jsonb_typeof(m.parts_json)='array' then m.parts_json else '[]'::jsonb end) part
 where role='user' and created_at>now()-interval '30 days' and part->>'type'='text'
 and user_id not in (${excluded})
), intents as (
 select user_id,case
 when body ~ '抠图|去背景|放大|修图|改图|remove background|upscale|retouch' then 'intentEdit'
 when body ~ '视频|分镜|运镜|video|storyboard|clip' then 'intentFilm'
 when body ~ '电商|产品|主图|商品|product|ecommerce' then 'intentProduct'
 when body ~ '海报|封面|社媒|poster|logo|thumbnail' then 'intentDesign'
 when body ~ '积分|价格|多少钱|credits|price|cost' then 'intentPrice'
 else 'intentOther' end category from messages
) select category,count(distinct user_id)::int users,count(*)::int parts from intents group by category order by users desc`;

export async function insights() {
  const db = getDb();
  const now = Date.now();
  const [segments, intents, [covers], failures, briefs, opportunities] = await Promise.all([
    db.execute(personaSQL),
    db.execute(intentSQL),
    db.execute(sql`select count(*) filter(where preview_image_url='' and reference_image_url='')::int missing,
 count(*)::int total from v3_kb_playbook where status='published'`),
    db.execute(sql`select model,count(*)::int attempts,count(*) filter(where status='failed')::int failed from ai_task
 where scene='v3-studio' and created_at>now()-interval '24 hours' and user_id not in (${excluded})
 group by model having count(*) filter(where status='failed')>0 order by failed desc limit 5`),
    db.execute(briefQuery({start: now - 30 * 86400000, end: now})),
    db.execute(sql`select d->>'keyword' keyword, d->>'target' target, d->'existing' existing,
      jsonb_array_length(d->'evidence') domains, d->'fresh' new_urls
      from v3_ops_control c, jsonb_array_elements(c.value->'drafts') d where c.key='research' limit 8`),
  ]);
  return {
    seoOpportunities: Array.from(opportunities),
    studioBriefs30d: Array.from(briefs),
    segments30d: Array.from(segments),
    intents30d: Array.from(intents),
    covers,
    failures24h: Array.from(failures),
  };
}

export const analystRules =
  'Use only supplied aggregates. SEO opportunities are competitor sitemap matches, not ranking or search volume. Relate them to studioBriefs30d and suggest an experiment for an existing page before proposing a new URL. Segments are mutually exclusive creators who chatted or attempted creation in the rolling 30 days ending now, excluding admins and test accounts. segChat means no task, segPending means attempted but no completion, segMixed completed both media types. repeat means completed on 2+ distinct days. buyers have a recorded payment or current subscription. Intents are approximate keyword counts of message parts, users may overlap. Do not infer demographics, LTV, churn, causality or quote conversations. Separate this window from yesterday and all-time KPIs. Give evidence with denominator, limitations for small samples, and up to three prioritized actions with an owner role, success metric and review time. Do not claim you executed actions.';

export function reportOptions(provider: string, model: string) {
  return {
    maxOutputTokens: 4096,
    ...(provider === 'openai-compatible' && /^deepseek-v4/i.test(model)
      ? { providerOptions: { 'openai-compatible': { thinking: { type: 'disabled' } } } }
      : {}),
  };
}
