import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { getTableConfig } from 'drizzle-orm/pg-core';
import type Stripe from 'stripe';
import type { getDb } from '../src/lib/db';
import { aiTask, order, credit, subscription, v3CreativeSession } from '../src/lib/db/schema';
import { consumeUserCredits, failAndRefund } from '../src/lib/billing/credits';
import { settleStripeEvent } from '../src/lib/billing/stripe';
import { purgeExpiredVideos } from '../src/lib/storage/r2';
import { studioRequestError, studioText } from '../src/lib/i18n/ui-extra';
import { SUPPORTED_LOCALES } from '../src/lib/i18n/locale';
import { expiredVideoKey, isExpired, videoExpiry } from '../src/lib/storage/retention';
import { buildKiePayload, taskTimedOut, appendSessionAsset } from '../src/lib/ai/media-engine';
import { MODEL_CATALOG, getAllowedDurationsForModel, normalizeMediaParams } from '../src/lib/ai/model-catalog';

test('valid catalog options preserve duration, resolution and positive pricing', () => {
  for (const d of MODEL_CATALOG) for (const resolution of d.resolutions)
    for (const aspectRatio of d.aspectRatios)
      for (const durationSec of d.mediaType === 'video' ? getAllowedDurationsForModel(d, resolution) : [undefined]) {
        const n = normalizeMediaParams(d.id, { resolution, aspectRatio, durationSec });
        assert.equal(n.durationSec, durationSec);
        assert.equal(n.resolution, resolution);
        assert.ok(Number.isInteger(n.credits) && n.credits > 0);
      }
});

test('bounded cleanup and task deadlines', () => {
  const now = Date.now();
  assert.ok(expiredVideoKey('v3/retained/' + now + '/abcd-0.mp4', now));
  assert.ok(!expiredVideoKey('v3/retained/' + (now+1) + '/abcd-0.mp4', now));
  assert.ok(!expiredVideoKey('v3/generated/' + now + '/abcd.mp4', now));
  assert.ok(!expiredVideoKey('v3/retained/' + now + '/../a.mp4', now));
  assert.ok(!isExpired({}, now));
  assert.ok(isExpired({ expiresAt: new Date(now).toISOString() }, now));
  const createdAt = new Date(now - 31*60_000);
  assert.ok(taskTimedOut({ mediaType: 'image', createdAt }, now));
  assert.ok(!taskTimedOut({ mediaType: 'video', createdAt }, now));
  assert.ok(taskTimedOut({ mediaType: 'video', createdAt }, now + 90*60_000));
});

test('isolated PostgreSQL ledger', async t => {
  const pg = new PGlite();
  t.after(() => pg.close());
  // Only the four tables exercised here, no connection to the application DB.
  for (const table of [order, subscription, credit, aiTask, v3CreativeSession]) {
    const { name, columns } = getTableConfig(table);
    const defs = columns.map(c => '"' + c.name + '" ' + c.getSQLType()
      + (c.primary ? ' primary key' : c.isUnique ? ' unique' : '')
      + (['created_at', 'updated_at'].includes(c.name) ? ' default now()' : ''));
    await pg.exec('CREATE TABLE "' + name + '" (' + defs.join(',') + ')');
  }
  const db = drizzle(pg) as unknown as ReturnType<typeof getDb>;
  await t.test('four completions preserve board assets, ignore duplicate and foreign tasks', async () => {
    await db.insert(v3CreativeSession).values({ id: 'board', userId: 'u', generatedAssetsJson: [] });
    const append = (id: string, user = 'u') => db.transaction(tx =>
      appendSessionAsset(tx, 'board', user, {
        id, taskId: id, imageUrl: '/image', prompt: 'test', model: 'm',
        aspectRatio: '1:1', createdAt: new Date().toISOString(),
      }));
    await Promise.all(['1','2','3','4'].map(id => append(id)));
    await append('2');
    await append('5', 'other');
    const [board] = await db.select().from(v3CreativeSession);
    assert.deepEqual(board.generatedAssetsJson.map(a => a.taskId).sort(), ['1','2','3','4']);
  });
  const now = new Date('2030-01-01T00:00:00Z');
  const end = now.getTime()/1000 + 31*86400;
  const stripe = { subscriptions: { retrieve: async () => ({
    items: { data: [{ current_period_end: end }] }
  }) } } as unknown as Stripe;
  const send = (type: string, object: object) =>
    settleStripeEvent({ type, data: { object } } as Stripe.Event, stripe, db);
  const userId = 'u';
  const days = async () => (Date.parse(await videoExpiry(userId, now, db))-now.getTime())/86400000;
  const pay = (id: string, sub?: string) => send('checkout.session.completed',
    { metadata: { order_no: id }, subscription: sub, payment_status: 'paid' });
  for (const id of ['pack','sub']) {
    await db.insert(order).values({ id, orderNo: id, userId, amount: 100, currency: 'usd',
      status: 'created', paymentProvider: 'stripe', checkoutInfo: '{}', creditsAmount: 37,
      paymentType: id === 'pack' ? 'one-time' : 'subscription', creditsValidDays: id === 'pack' ? 0 : 30 });
  }
  await t.test('failed grant rolls back order and subscription', async () => {
    await pg.exec('alter table credit add constraint fail_grant check (credits < 0)');
    await assert.rejects(pay('sub','s'));
    assert.equal((await db.select().from(subscription)).length, 0);
    assert.equal((await db.select().from(order)).filter(r => r.status === 'paid').length, 0);
    await pg.exec('alter table credit drop constraint fail_grant');
  });
  await t.test('retention tiers, payment replay, calendar expiry', async () => {
    assert.equal(await days(), 3);
    await Promise.all([pay('pack'), pay('pack')]);
    assert.equal(await days(), 7);
    await pay('sub', 's');
    assert.equal(await days(), 30);
    const grants = await db.select().from(credit);
    assert.equal(grants.length, 2);
    assert.equal(grants[0].expiresAt, null);
    assert.equal(grants[1].expiresAt?.getTime(), end*1000);
  });
  await t.test('legacy and modern invoice replays preserve subscriber quota', async () => {
    const invoice = { id: 'in1', billing_reason: 'subscription_cycle',
      lines: { data: [{ period: { start: end, end: end + 28*86400 } }] } };
    const renew = (fields: object) => send('invoice.payment_succeeded', { ...invoice, ...fields });
    await Promise.all([renew({ subscription: 's' }), renew({ parent: { subscription_details: { subscription: 's' } } })]);
    const rows = (await db.select().from(credit)).filter(r => r.transactionScene === 'renewal');
    assert.equal(rows.length, 1);
    assert.equal(Number(rows[0].credits), 37);
    assert.equal(rows[0].expiresAt?.getTime(), (end+28*86400)*1000);
  });
  await t.test('mixed refund rolls back on error, restores once without changing expiry', async () => {
    const before = await db.select().from(credit);
    const debit = await consumeUserCredits({ userId, amount: 80, description: 'render' }, db);
    await db.insert(aiTask).values({ id: 't', userId, mediaType: 'video', provider: 'kie', model: 'test',
      prompt: 'test', status: 'processing', creditId: debit.creditId, costCredits: 80 });
    await pg.exec("alter table credit add constraint fail_refund check (transaction_scene <> 'refund')");
    await assert.rejects(failAndRefund('t', 'timeout', db));
    assert.equal((await db.select().from(aiTask))[0].status, 'processing');
    await pg.exec('alter table credit drop constraint fail_refund');
    const wins = await Promise.all([failAndRefund('t', 'timeout', db), failAndRefund('t', 'retry', db)]);
    assert.equal(wins.filter(Boolean).length, 1);
    const after = await db.select().from(credit);
    for (const original of before) {
      const row = after.find(r => r.id === original.id)!;
      assert.equal(row.remainingCredits, original.remainingCredits);
      assert.deepEqual(row.expiresAt, original.expiresAt);
    }
    assert.equal(after.filter(r => r.transactionScene === 'refund').length, 1);
  });
});

test('localized retention and billing messages', () => {
  for (const { code } of SUPPORTED_LOCALES) {
    assert.match(studioText(code, 'retention'), /3.*7.*30/);
    assert.equal(studioRequestError(code, 402, 'retry'), studioText(code, 'credits'));
  }
});

test('R2 cleanup only deletes expired V3 videos', async t => {
  const deleted: string[] = [];
  const now = Date.now();
  const stale = 'v3/retained/' + (now-1) + '/abcd-1.webm';
  const keys = [stale, 'v3/retained/' + (now+1) + '/abcd-0.mp4', 'v3/generated/a.png', 'v3/stitched/a.mp4'];
  t.mock.method(globalThis, 'fetch', async (request: Request) => {
    const url = new URL(request.url);
    if (request.method === 'DELETE') {
      deleted.push(url.pathname);
      return new Response(null, { status: 204 });
    }
    assert.equal(url.searchParams.get('prefix'), 'v3/retained/');
    return new Response('<ListBucketResult>' + keys.map(k => '<Contents><Key>' + k + '</Key></Contents>').join('') + '</ListBucketResult>');
  });
  assert.equal(await purgeExpiredVideos(now, { r2_bucket_name: 'test', r2_account_id: 'fixture',
    r2_access_key: 'fixture', r2_secret_key: 'fixture' }), 1);
  assert.deepEqual(deleted, ['/test/' + stale]);
});

test('Seedance Pro Fast uses the image-only jobs schema at the catalog price', () => {
  const model = 'bytedance/seedance-v1-pro-fast';
  const { def, credits } = normalizeMediaParams(model, { resolution: '720p', durationSec: 5 });
  assert.equal(credits, 18);
  assert.equal(def.supportsTextToMedia, false);
  const ref = 'https://example.org/image.jpg';
  const { body } = buildKiePayload(def, { userId: 'test', prompt: 'steam', model }, [ref]);
  assert.equal(body.model, 'bytedance/v1-pro-fast-image-to-video');
  assert.deepEqual(body.input, { prompt: 'steam', image_url: ref, duration: '5', resolution: '720p' });
});
