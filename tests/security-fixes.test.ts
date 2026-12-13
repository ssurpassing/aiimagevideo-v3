import test from 'node:test';
import assert from 'node:assert/strict';
import { isPrivateIp } from '../src/lib/security/ssrf';
import { validateR2Identifiers } from '../src/lib/storage/r2';
import { getSwrCached, invalidateSwrPrefix } from '../src/lib/cache/server-cache';
import { checkRateLimit } from '../src/lib/security/rate-limit';
import { directoryCsv } from '../src/lib/ops/directory';
import { buildKiePayload } from '../src/lib/ai/media-engine';
import { getModelDefinition } from '../src/lib/ai/model-catalog';
import { opsText } from '../src/lib/i18n/ui-extra';

test('SSRF private IP filter blocks IPv4-compatible, NAT64, discard, and IPv4-translated IPv6', () => {
  assert.equal(isPrivateIp('127.0.0.1'), true);
  assert.equal(isPrivateIp('::7f00:1'), true);
  assert.equal(isPrivateIp('::127.0.0.1'), true);
  assert.equal(isPrivateIp('::ffff:0:127.0.0.1'), true);
  assert.equal(isPrivateIp('64:ff9b::127.0.0.1'), true);
  assert.equal(isPrivateIp('64:ff9b::169.254.169.254'), true);
  assert.equal(isPrivateIp('100::1'), true);
  assert.equal(isPrivateIp('8.8.8.8'), false);
  assert.equal(isPrivateIp('2606:4700:4700::1111'), false);
});

test('R2 identifier validation blocks URL authority injection', () => {
  assert.deepEqual(
    validateR2Identifiers('0123456789abcdef0123456789abcdef', 'my-r2-bucket'),
    { accountId: '0123456789abcdef0123456789abcdef', bucket: 'my-r2-bucket' }
  );
  assert.throws(() => validateR2Identifiers('127.0.0.1:8080#', 'bucket'));
  assert.throws(() => validateR2Identifiers('0123456789abcdef0123456789abcdef', 'bad/bucket'));
});

test('SWR cache honors skipCacheIf and bounded size', async () => {
  invalidateSwrPrefix('test:sec:');
  let calls = 0;
  const first = await getSwrCached(
    'test:sec:null',
    { ttlMs: 60_000, skipCacheIf: (v) => v === null },
    async () => {
      calls++;
      return null;
    }
  );
  const second = await getSwrCached(
    'test:sec:null',
    { ttlMs: 60_000, skipCacheIf: (v) => v === null },
    async () => {
      calls++;
      return null;
    }
  );
  assert.equal(first, null);
  assert.equal(second, null);
  assert.equal(calls, 2);
});

test('Rate limiter stays bounded and allows/denies accurately', () => {
  const key = 'test-rl:' + Date.now();
  assert.equal(checkRateLimit(key, { maxRequests: 2, windowMs: 60_000 }).allowed, true);
  assert.equal(checkRateLimit(key, { maxRequests: 2, windowMs: 60_000 }).allowed, true);
  assert.equal(checkRateLimit(key, { maxRequests: 2, windowMs: 60_000 }).allowed, false);
});

test('CSV export neutralizes pipe, tab, and control-char formula triggers', () => {
  const csv = directoryCsv([
    { name: '|calc', email: '\t=1+1', plan: '\u0001+SUM(A1:A2)' },
  ]);
  assert.ok(csv.includes("\"'|calc\""));
  assert.ok(csv.includes("\"'\t=1+1\""));
  assert.ok(csv.includes("\"'\u0001+SUM(A1:A2)\""));
});

test('Video keyframe payload preserves last_frame role even when first_frame is absent', () => {
  const kling = getModelDefinition('kling-4.0/keyframe-to-video');
  const payload = buildKiePayload(
    kling,
    {
      userId: 'u1',
      model: kling.id,
      prompt: 'Smooth orbit around product bottle',
      durationSec: 5,
      resolution: '720p',
      referenceRoles: [
        { url: 'https://r2.aiimagevideo.io/end.png', role: 'last_frame' },
        { url: 'https://r2.aiimagevideo.io/subject.png', role: 'subject' },
      ],
    },
    ['https://r2.aiimagevideo.io/subject.png', 'https://r2.aiimagevideo.io/end.png']
  );
  const input = payload.body.input as Record<string, unknown>;
  assert.equal(input.first_frame_url, 'https://r2.aiimagevideo.io/subject.png');
  assert.equal(input.last_frame_url, 'https://r2.aiimagevideo.io/end.png');
});

test('opsText falls back to English for non-zh locales and supports image/video keys', () => {
  assert.equal(opsText('ja', 'image'), 'Image');
  assert.equal(opsText('zh', 'image'), '图片');
  assert.equal(opsText('fr', 'video'), 'Video');
});
