import { withdrawPublication } from '@/lib/ops/review';
import { refreshResearch, type Research } from '@/lib/ops/research';
import { persistedDraft } from '@/lib/kb/harvester';
import { control } from '@/lib/ops/events';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { checkAdminAccess } from '@/lib/auth/admin-guard';
import { getDb, getRuntimeConfigs } from '@/lib/db';
import { MODEL_CATALOG } from '@/lib/ai/model-catalog';
import { pollMediaTask } from '@/lib/ai/media-engine';
import { ensureOps, eventSQL, saveSQL, record } from '@/lib/ops/events';
import { readOps } from '@/lib/ops/read';
import { dailyAnalysis } from '@/lib/ops/daily';
import { inventory } from '@/lib/ops/probes';
import { getSwrCached, invalidateSwrPrefix } from '@/lib/cache/server-cache';

export const dynamic = 'force-dynamic';
const denied = () => Response.json({ error: 'Unauthorized' }, { status: 401 });
const bad = () => Response.json({ error: 'Invalid operation' }, { status: 400 });
const failed = () => Response.json({ error: 'Operation failed' }, { status: 500 });

export async function GET(req: Request) {
  if (!(await checkAdminAccess(req)).allowed) return denied();
  try {
    await ensureOps();
    const params = new URL(req.url).searchParams;
    const cacheParams = new URLSearchParams(params);
    cacheParams.delete('fresh');
    cacheParams.sort();
    const get = () => readOps(params);
    const payload = ['queue', 'user', 'audit'].includes(params.get('mode') || '')
      ? await get()
      : await getSwrCached(
          'admin:ops:' + cacheParams.toString(),
          { ttlMs: 15000, staleMs: 30000, forceFresh: params.has('fresh') },
          get,
        );
    return Response.json(payload, { headers: { 'Cache-Control': 'private,no-store' } });
  } catch (e) {
    if (e instanceof RangeError) return bad();
    console.error('[ops]', e instanceof Error ? e.cause || e.name : 'query');
    return failed();
  }
}

const input = z.object({
  action: z.enum([
    'pause',
    'feature',
    'sync',
    'test',
    'suspend',
    'note',
    'costs',
    'withdrawPublication',
    'research',
    'saveIdea',
    'analyze',
    'inventory',
  ]),
  idea: z.string().max(300).optional(),
  id: z.string().min(1).max(128).optional(),
  value: z.boolean().optional(),
  note: z.string().max(500).optional(),
  locale: z.enum(['zh', 'en']).default('zh'),
  costs: z
    .object({
      hosting: z.number().min(0).max(1e6),
      storage: z.number().min(0).max(1e6),
      search: z.number().min(0).max(1e6),
      fees: z.number().min(0).max(100),
    })
    .optional(),
});
export async function POST(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) return denied();
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad();
  const { action, id, value, note, locale, costs } = parsed.data;
  const db = getDb();
  const actor = access.user?.id;
  try {
    await ensureOps();
    if (action === 'withdrawPublication') {
      if (!id) return bad();
      await withdrawPublication(id, actor);
    } else if (action === 'research') {
      await refreshResearch();
    } else if (action === 'saveIdea') {
      const research = await control<Research|null>('research', null);
      const idea = research?.ideas.find(row => row.url === parsed.data.idea);
      if (!idea || idea.asset) return bad();
      await persistedDraft(idea, new URL(idea.url).hostname);
    } else if (action === 'sync') {
      const [t] = await db.execute(
        sql`select id from ai_task where id=${id || ''} and scene='v3-studio' and provider='kie' and status in ('pending','processing')`,
      );
      if (!t) return bad();
      await pollMediaTask(String(t.id));
    } else if (action === 'inventory') {
      await db.execute(saveSQL('inventory', await inventory()));
    } else if (action === 'analyze') {
      await dailyAnalysis(locale, actor);
    } else {
      let key = '';
      let setting: unknown = value;
      let config = false;
      if (action === 'costs') {
        if (!costs) return bad();
        key = 'costs';
        setting = costs;
      } else {
        if (!id || (action !== 'note' && value === undefined)) return bad();
        if (action === 'pause' || action === 'feature') {
          const model = MODEL_CATALOG.find((m) => m.id === id);
          if (!model || (action === 'feature' && value && model.defaultCredits >= 110)) return bad();
          const cfg = await getRuntimeConfigs(true);
          if (
            action === 'pause' &&
            value &&
            !MODEL_CATALOG.some(
              (m) =>
                m.id !== id &&
                m.mediaType === model.mediaType &&
                m.supportsTextToMedia &&
                m.defaultCredits < 110 &&
                cfg['ops_pause_' + m.id] !== '1',
            )
          )
            return bad();
          config = true;
          key = 'ops_' + action + '_' + id;
        } else {
          const [target] = await db.execute(sql`select id from "user" where id=${id}`);
          if (!target) return bad();
          if (action === 'suspend') {
            if (id === actor) return bad();
            const [admin] = await db.execute(
              sql`select ur.id from user_role ur join role r on r.id=ur.role_id where user_id=${id} and r.name in ('admin','super_admin')`,
            );
            if (admin) return bad();
            config = true;
            key = 'ops_suspend_' + id;
          } else {
            key = action + ':' + id;
            if (action === 'note') setting = note || '';
          }
        }
      }
      await db.transaction(async (tx) => {
        if (config)
          await tx.execute(
            sql`insert into config(name,value) values(${key},${value ? '1' : '0'}) on conflict(name) do update set value=excluded.value`,
          );
        else await tx.execute(saveSQL(key, setting));
        await tx.execute(eventSQL('audit', action, actor, { target: id, value, costs }));
      });
      if (config) await getRuntimeConfigs(true);
    }
    if (['sync', 'inventory', 'analyze', 'research', 'saveIdea'].includes(action))
      await record('audit', action, actor, { target: id });
    invalidateSwrPrefix('admin:');
    return Response.json({ ok: true });
  } catch {
    await record('audit', action + ':failed', actor, { target: id });
    return failed();
  }
}
