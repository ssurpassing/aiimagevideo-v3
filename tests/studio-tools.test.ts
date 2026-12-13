import test from 'node:test';
import assert from 'node:assert/strict';
import { conversationOnly } from '../src/lib/ai/conversation';
import { planBrief, quoteFor } from '../src/lib/ai/studio-tools';
import { getModelDefinition, normalizeMediaParams } from '../src/lib/ai/model-catalog';
import { parseFeed } from '../src/lib/kb/harvester';
import { resolveMedia, reusableCover } from '../src/lib/kb/covers';

test('choices and questions never authorize a direct render', () => {
  for (const text of [
    '1',
    '选1',
    '第一个',
    'A',
    '这个',
    '你觉得怎么样',
    '先讨论一下',
    'how much is it?',
    'ok',
    '不要生成',
  ])
    assert.equal(conversationOnly(text), true, text);
  for (const text of ['生成一张白底红杯子', 'A studio photograph of two apples', '用第1个方案直接生成'])
    assert.equal(conversationOnly(text), false, text);
});
test('brief preserves known inputs and shot durations', () => {
  const plan = planBrief('storyboard', 'coffee', 'office workers', undefined, 15);
  assert.deepEqual(plan.missing, ['channel']);
  assert.equal(plan.beats?.at(-1)?.to, 15);
});
test('quote uses live model settings and refuses unsupported references', () => {
  const id = 'flux-3/klein';
  const ctx = {
    models: [getModelDefinition(id)],
    userId: 'u',
    sessionId: 's',
    referenceCount: 0,
    usesFrames: false,
    onCall: () => {},
  };
  assert.equal(
    quoteFor(ctx, id, { resolution: '1K', count: 3 }).total,
    3 * normalizeMediaParams(id, { resolution: '1K' }).credits,
  );
  assert.ok(quoteFor(ctx, 'unavailable', {}).error);
  assert.ok(quoteFor({ ...ctx, referenceCount: 40 }, id, {}).error);
});
test('cover parsing handles nested files, external references and attributed video sources', () => {
  const src = { repo: 'example/repo', branch: 'main', filePath: 'docs/gallery.md', mediaType: 'image' };
  assert.equal(
    resolveMedia('../assets/photo.png', src),
    'https://raw.githubusercontent.com/example/repo/main/assets/photo.png',
  );
  assert.equal(resolveMedia('javascript:example', src), '');
  assert.equal(resolveMedia('../../../other.png', src), '');
  const prompt = 'A small rowboat floating on a lake, morning mist and dramatic lighting in a forest.';
  const [entry] = parseFeed(
    JSON.stringify({
      cases: [
        { title: 'Rowboat', exact_prompt: prompt, image_urls: { 512: 'https://example.org/img.webp' } },
      ],
    }),
    { ...src, filePath: 'cases.json' },
  );
  assert.equal(entry.referenceImageUrl, 'https://example.org/img.webp');
  assert.equal(entry.cover, undefined);
  const url =
    'https://github.com/YouMind-OpenLab/awesome-seedance-2-prompts/releases/download/videos/288.mp4';
  assert.equal(reusableCover('itgoyo/awesome-seedance-prompt', '', url)?.kind, 'frame');
  assert.equal(reusableCover('example/repo', '', url), undefined);
});
