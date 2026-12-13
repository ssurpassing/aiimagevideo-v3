import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed } from '../src/lib/kb/harvester';
import { feeds, interleave } from '../src/lib/kb/sources';
import { getModelDefinition } from '../src/lib/ai/model-catalog';

const prompt =
  'A cyclist crosses a sunlit bridge as the camera tracks the front wheel in a smooth continuous shot.';
const file = { repo: 'example/library', filePath: 'README.md', branch: 'main', mediaType: 'video' };
const md = (title: string, body: string) => '### ' + title + '\n\n```text\n' + body + '\n```\n';

test('all curated feeds use active text-capable models and compatible output settings', () => {
  for (const feed of feeds) {
    const model = getModelDefinition(feed.model);
    assert.equal(model.id, feed.model);
    assert.ok(model.apiModelT2M);
    const text = feed.filePath.endsWith('.json')
      ? JSON.stringify([{ title: 'Tracking shot', prompt, aspect: '99:1' }])
      : md('Tracking shot', prompt);
    const [item] = parseFeed(text, { ...file, ...feed });
    assert.equal(item.mediaType, model.mediaType);
    assert.ok(model.aspectRatios.includes(item.aspectRatio));
    assert.equal(item.reportJson.recommendedResolution, model.defaultResolution);
  }
});

test('Markdown and JSON share hashes and exclude repository instructions', () => {
  const rows = parseFeed(
    md('Repository Structure', prompt) +
      md('Example code', 'npm install ' + prompt) +
      md('Tracking shot', prompt),
    file,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].mediaType, 'video');
  const json = { ...file, mediaType: 'image', filePath: 'prompts.json' };
  const [item] = parseFeed(
    JSON.stringify([null, { title_en: 'Bicycle', title_zh: '单车', prompt_en: prompt.toUpperCase() }]),
    json,
  );
  assert.equal(item.titleZh, '单车');
  assert.equal(item.contentHash, rows[0].contentHash);
  assert.equal(
    parseFeed(JSON.stringify({ cases: [{ title: 'Bicycle', exact_prompt: prompt }] }), json)[0]
      .contentHash,
    item.contentHash,
  );
  assert.throws(() => parseFeed('{}', json));
});

test('different files in a single repository share a turn', () => {
  assert.deepEqual(
    interleave(['A1', 'A2', 'B1', 'C1', 'C2', 'C3'], (v) => v[0]),
    ['A1', 'B1', 'C1', 'A2', 'C2', 'C3'],
  );
});
