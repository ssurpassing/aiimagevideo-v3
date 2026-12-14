import { briefQuery } from '../src/lib/ops/briefs';
import {personaSQL,intentSQL} from '../src/lib/ops/insights';
import {coverQuotaSQL,missingPreview} from '../src/lib/kb/auto-covers';
import { directoryQuery, directoryCsv } from '../src/lib/ops/directory';
import { creationDetail, creationList, filters, presentCreation } from '../src/lib/ops/creations';
import { adminLocale, SUPPORTED_LOCALES } from '../src/lib/i18n/locale';
import { opsText } from '../src/lib/i18n/ui-extra';
import { alertSQL, changes } from '../src/lib/ops/monitor';
import { serviceSQL } from '../src/lib/ops/read';
import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { getTableConfig } from 'drizzle-orm/pg-core';
import {
  session,
  account,
  aiTask,
  order,
  credit,
  subscription,
  user,
  userRole,
  role,
  v3CreativeSession,
  v3CreativeMessage,
  v3LlmUsage,
  v3SystemEvent,
  v3KbHarvestRun,
} from '../src/lib/db/schema';
import { metricsQuery, billingTotals } from '../src/lib/ops/metrics';
import { schemaSql } from '../src/lib/ops/events';
import { windowFor } from '../src/lib/ops/range';

test('Shanghai periods compare equivalent partial days', () => {
  const now = Date.parse('2026-04-03T18:30:00Z');
  const r = windowFor(new URLSearchParams('period=today'), now);
  assert.equal(now - r.start, 2.5 * 3600000);
  assert.equal(r.previousEnd - r.previous, now - r.start);
  assert.throws(() => windowFor(new URLSearchParams('period=custom&from=bad')));
});

test('ops aggregates full ledger separately from filtered V3 usage', async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());
  for (const table of [
    session,
    account,
    aiTask,
    order,
    credit,
    subscription,
    user,
    userRole,
    role,
    v3CreativeSession,
    v3CreativeMessage,
    v3LlmUsage,
    v3SystemEvent,
    v3KbHarvestRun,
  ]) {
    const { name, columns } = getTableConfig(table);
    await pg.exec(
      'create table "' +
        name +
        '" (' +
        columns.map((c) => '"' + c.name + '" ' + c.getSQLType()).join(',') +
        ')',
    );
  }
  for (const q of schemaSql) await pg.exec(q);
  await pg.exec(`
 insert into "user"(id,created_at) values ('a',now()-interval '1 day'),('b',now()-interval '1 day');
 insert into role(id,name,status) values ('1','admin','active');
 insert into user_role(user_id,role_id) values ('a','1');
 insert into subscription(user_id,status,currency,interval,amount) select 'b','active','usd','year',1200 from generate_series(1,120);
 insert into "order"(order_no,user_id,status,currency,amount,paid_at,payment_type) values ('v3ord_1','a','paid','usd',9900,now()-interval '2 minutes','one-time'),('v3ord_2','b','paid','usd',1500,now()-interval '2 minutes','one-time');
 insert into ai_task(user_id,scene,provider,model,media_type,cost_credits,created_at,completed_at,status,options) values
 ('b','v3-studio','kie','example','image',7,now()-interval '5 minutes',now()-interval '4 minutes','completed','{}');
 insert into v3_ops_event(actor,kind,subject,data,at) values ('b','view','/studio','{"visitor":"v"}',now()-interval '7 minutes'),
 ('b','direct','','{"visitor":"v"}',now()-interval '6 minutes'), ('b','view','/pricing','{"visitor":"v"}',now()-interval '3 minutes');
 `);
  const db = drizzle(pg);
  await pg.exec(`insert into v3_ops_event(actor,kind,subject,data,at) values
    (null,'briefOpen','grok-ai-generator','{"visitor":"v"}',now()-interval '8 minutes'),
    ('b','briefOpen','product-image-to-video','{"visitor":"v"}',now()-interval '7 minutes'),
    ('b','referenceUpload','','{"visitor":"v"}',now()-interval '6 minutes'),
    ('a','briefOpen','ai-product-image-generator','{"visitor":"internal"}',now()-interval '6 minutes')`);
  const entries = await db.execute(briefQuery(windowFor(new URLSearchParams('period=7'), Date.now()+1000), false, 'view'));
  assert.deepEqual(entries.rows,[{subject:'/studio',visit:1,uploads:1,intent:1,renders:1,newbuyers:1}]);
  const briefs = await db.execute(briefQuery(windowFor(new URLSearchParams('period=7'),Date.now()+1000)));
  assert.deepEqual(briefs.rows,[{subject:'grok-ai-generator',visit:1,uploads:1,intent:1,renders:1,newbuyers:1}]);
  await pg.exec("delete from v3_ops_event where kind in ('briefOpen','referenceUpload')");

  await pg.exec(`insert into v3_creative_message(user_id,role,created_at,parts_json) values
   ('a','user',now(),'[{"type":"text","text":"private video"}]'),
   ('b','user',now(),'[{"type":"text","text":"product private"}]');
   insert into v3_ops_event(kind,at) values ('kb_cover',now()),('kb_cover',now()-interval '2 days')`);
  assert.equal((await db.execute(coverQuotaSQL)).rows[0].used,1);
  const {sql}=await import('drizzle-orm');
  const needsCover=await db.execute(sql`select id from (values
    (1,'','https://media.pixexid.com/a.webp'),(2,'',''),(3,'','https://example.org/img.jpg'),
    (4,'https://r2.aiimagevideo.io/a.webp','https://media.pixexid.com/a.webp')
  ) as p(id,preview_image_url,reference_image_url) where ${missingPreview} order by id`);
  assert.deepEqual(needsCover.rows,[{id:1},{id:2}]);
  assert.deepEqual((await db.execute(intentSQL)).rows,[{category:'intentProduct',users:1,parts:1}]);
  const segment=(await db.execute(personaSQL)).rows[0];
  assert.equal(segment.segment,'segImage');
  assert.equal(segment.buyers,1);
  await pg.exec("delete from v3_creative_message; delete from v3_ops_event where kind='kb_cover'");

  await pg.exec(`
    insert into account(user_id,provider_id) values ('a','google'),('a','credential');
    insert into "session"(id,user_id,created_at,expires_at,token) values
      ('s','a',now(),now()+interval '1 hour','private-token'),('s2','a',now()-interval '3 days',now()-interval '1 day','private-token');
    insert into v3_ops_event(actor,kind,subject,data) values ('a','login','google','{"sid":"s"}');
  `);
  const directory = async (params: string) => (await db.execute(directoryQuery(new URLSearchParams(params)))).rows[0];
  const list = await directory('sort=paid');
  assert.equal(list.total, 2);
  assert.equal(list.valid, 1);
  const [first] = list.users as Record<string,unknown>[];
  assert.equal(first.paid, 99);
  assert.equal(first.frequency, 2);
  assert.equal(first.sessions, 1);
  assert.equal(first.method, 'google');
  assert.ok(!JSON.stringify(list).includes('private-token'));
  assert.equal((await directory('tier=pack&provider=google&activity=valid')).total, 1);
  assert.equal((await directory('tier=member&activity=missing')).total, 1);
  assert.deepEqual((await directory('page=2')).users, []);
  assert.equal((await directory('q=%25')).total, 0);
  assert.ok(directoryCsv([{name:' =cmd'}]).includes("' =cmd"));
  await pg.exec('delete from "session"');
  assert.equal((await directory('activity=valid')).total, 0);
  assert.equal((await directory('activity=week')).total, 1);
  assert.equal(Number((await db.execute(alertSQL)).rows[0].refunds), 0);
  assert.equal((await db.execute(serviceSQL)).rows[0].service, 'Kie · image');
  assert.deepEqual(changes({ cpu: 90, ram: 90 }, { ram: 91, disk: 88 }), [
    { key: 'cpu', open: false, value: 0 },
    { key: 'disk', open: true, value: 88 },
  ]);
  const totals = (await db.execute(billingTotals)).rows[0];
  assert.equal(Number(totals.mrr), 12000);
  const r = windowFor(new URLSearchParams('period=7'));
  for (const internal of [false, true]) {
    const result = (await db.execute(metricsQuery(r, internal))).rows[0];
    const stats = result.stats as Array<Record<string, number | string>>;
    const current = stats.find((s) => s.period === 'current' && s.slot === null)!;
    assert.equal(current.revenue, internal ? 114 : 15);
    assert.equal(current.credits, 7);
    assert.deepEqual(result.funnel, [1, 1, 1, 1, 1, 1]);
  }
  await pg.exec(`
    insert into ai_task(id,user_id,scene,provider,model,media_type,cost_credits,created_at,status) values
    ('abcd1234-old','b','v3-studio','kie','example','image',4,now()-interval '1 minute','failed'),
    ('modern','b','v3-studio','kie','example','image',7,now()-interval '1 minute','failed'),
    ('unpaid','b','v3-studio','kie','example','image',9,now()-interval '1 minute','failed');
    insert into credit(user_id,transaction_scene,transaction_no,description,credits) values
    ('b','refund','old','Refund (abcd1234)',4),('b','refund','v3refund_modern','Refund modern',7),
    ('a','refund','v3refund_unpaid','Refund unpaid',9);
  `);
  const result = (await db.execute(metricsQuery(r, false))).rows[0];
  assert.equal((result.models as { returned: number }[])[0].returned, 11);
  assert.equal(Number((await db.execute(alertSQL)).rows[0].refunds), 1);
  await pg.exec(`
    insert into v3_creative_session(id,user_id,title,updated_at) values ('board','b','Board',now()),('empty','a','No render',now()),('guest',null,'Unlinked',now());
    insert into v3_creative_message(id,session_id,user_id,role,parts_json,created_at)
    select i::text,'board','b','user',jsonb_build_array(jsonb_build_object('type','text','text','needle'||repeat('x',500))),now() from generate_series(1,15) i;
    insert into ai_task(id,user_id,scene,model,status,options,prompt,created_at) values
      ('one','b','v3-studio','m','completed','{"sessionId":"board"}','original',now()),
      ('foreign','a','v3-studio','m','completed','{"sessionId":"board"}','private',now());
  `);
  const search = async (q: object) => (await db.execute(creationList(filters.parse(q)))).rows;
  assert.equal(
    (
      await search({
        q: 'needle',
        model: 'm',
        from: '2020-01-01',
        to: '2099-01-01',
        status: 'completed',
      })
    ).length,
    1,
  );
  assert.equal((await search({ uid: 'a', q: 'needle' })).length, 0);
  assert.equal((await search({ q: 'No render' })).length, 1);
  const get = async (id: string) =>
    presentCreation((await db.execute(creationDetail({ kind: 'task', id }))).rows[0], '');
  const detail = await get('one');
  assert.equal(detail.messages.length, 15);
  assert.equal(detail.messages[0].body.length, 506);
  assert.deepEqual(
    detail.renders.map((t) => t.prompt),
    ['original'],
  );
  assert.equal((await get('foreign')).messages.length, 0);
  assert.equal((await search({ q: 'Unlinked' })).length, 1);
  assert.ok((await search({})).length > 0);
  const board = (await db.execute(creationDetail({ kind: 'session', id: 'board' }))).rows[0];
  assert.equal(presentCreation(board, '').renders.length, 1);
});

test('admin language is independent of the six public languages', () => {
  assert.equal(adminLocale(), 'zh');
  assert.equal(opsText(adminLocale('en'), 'overview'), 'Overview');
  for (const { code } of SUPPORTED_LOCALES) {
    if (code !== 'en') assert.equal(opsText(adminLocale(code), 'overview'), '运营总览');
    assert.notEqual(opsText(code, 'missing'), 'missing');
  }
});

test('creation previews omit expired media, provider internals and unsupported links', () => {
  const view = presentCreation(
    {
      renders: [
        {
          urls: ['https://example.org/film.mp4'],
          expiry: '2020-01-01',
          opts: { secret: 'internal' },
          refs: ['javascript:void(0)', 'https://example.org/ok.jpg'],
        },
      ],
      messages: [
        {
          parts: [
            {
              type: 'tool-publish_visual_board',
              output: { conceptCards: [{ cardId: 'x', prompt: 'concept' }] },
            },
            { type: 'reasoning', text: 'internal' },
          ],
        },
      ],
    },
    '',
  );
  assert.equal(view.renders[0].expired, true);
  assert.deepEqual(view.renders[0].urls, []);
  assert.deepEqual(view.renders[0].refs, ['https://example.org/ok.jpg']);
  assert.equal(view.messages[0].cards[0].prompt, 'concept');
  assert.ok(!JSON.stringify(view).includes('internal'));
});
