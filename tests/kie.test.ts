import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MODEL_CATALOG, getAllowedDurationsForModel, normalizeMediaParams, findModel } from '../src/lib/ai/model-catalog';
import { buildKiePayload } from '../src/lib/ai/media-engine';
import { fitSeedanceVideo, probeVideoFile } from '../src/lib/media/ffmpeg';

// Input field constraints extracted from https://docs.kie.ai/llms.txt OpenAPI pages, 2026-12-13.
// Keep independent of the runtime catalog so changes to provider IDs or fields fail here.
type Field = { type: string; enum?: unknown[]; maxItems?: number; minimum?: number; maximum?: number };
const contracts: Record<string, { required: string[]; fields: Record<string, Field> }> =
  JSON.parse(readFileSync('tests/kie-contracts.json', 'utf8'));
const ref = 'https://example.org/photo.png';
const base = { userId: 'test', prompt: 'a still life on a table' };

test('all catalog routes satisfy Kie input schemas across resolutions, durations and ratios', t => {
  const seen = new Set<string>();
  let count = 0;
  for (const def of MODEL_CATALOG) {
    assert.equal(normalizeMediaParams(def.id).credits, def.defaultCredits);
    for (const resolution of def.resolutions)
      for (const aspectRatio of def.aspectRatios)
        for (const durationSec of def.mediaType === 'video' ? getAllowedDurationsForModel(def, resolution) : [undefined])
          for (const refs of def.supportsTextToMedia ? [[], [ref]] : [[ref]]) {
            const { body, endpoint } = buildKiePayload(def, {
              ...base, model: def.id, resolution, durationSec, aspectRatio,
            }, refs, 'https://example.org/callback');
            assert.ok(endpoint.endsWith('/jobs/createTask'));
            assert.equal(body.callBackUrl, 'https://example.org/callback');
            const model = String(body.model);
            const schema = contracts[model];
            assert.ok(schema, model);
            const input = body.input as Record<string, unknown>;
            for (const key of schema.required) assert.ok(input[key] !== undefined, model + ' missing ' + key);
            for (const [key, value] of Object.entries(input)) {
              const field = schema.fields[key];
              const label = model + ' ' + key + '=' + value;
              assert.ok(field, label);
              assert.equal(field.type, Array.isArray(value) ? 'array' : Number.isInteger(value) ? 'integer' : typeof value, label);
              if (field.enum) assert.ok(field.enum.includes(value), label);
              if (field.maxItems && Array.isArray(value)) assert.ok(value.length <= field.maxItems, label);
              if (typeof value === 'number') {
                assert.ok(value >= (field.minimum ?? -Infinity) && value <= (field.maximum ?? Infinity), label);
              }
            }
            if (refs.length) assert.ok(JSON.stringify(input).includes(ref), model);
            seen.add(model);
            count++;
          }
  }
  assert.deepEqual(seen, new Set(Object.keys(contracts)));
  t.diagnostic(count + ' combinations, ' + seen.size + ' provider routes');
});

test('price tiers, reference charges and unsupported requests', () => {
  const model = 'bytedance/seedance-v1-pro-fast';
  assert.deepEqual(['720p','1080p'].flatMap(resolution => [5,10].map(durationSec =>
    normalizeMediaParams(model, { resolution, durationSec }).credits)), [18,40,40,80]);
  assert.equal(normalizeMediaParams('seedream/5-5', { referenceCount: 2 }).credits, 11);
  assert.equal(normalizeMediaParams('google/gemini-omni-flash-1-2').credits, 22);
  assert.equal(findModel('invalid'), undefined);
  assert.throws(() => buildKiePayload(findModel(model)!, { ...base, model }, []));
  assert.throws(() => buildKiePayload(findModel(model)!, { ...base, model }, [ref, ref+'2']));
  const omni = 'google/gemini-omni-flash-1-2';
  assert.throws(() => buildKiePayload(findModel(omni)!, { ...base, model: omni, durationSec: 11,
    referenceRoles: [{ role: 'first_frame', url: ref }] }, [ref, ref+'2']));
});

test('Seedance square, landscape and portrait outputs retain audio and duration', {
  skip: ['ffmpeg','ffprobe'].some(bin => spawnSync(bin, ['-version']).status !== 0),
}, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'aiiv-test-'));
  try {
    const path = join(dir, 'test.mp4');
    execFileSync('ffmpeg', ['-v','error','-f','lavfi','-i','testsrc2=size=1248x704:rate=12',
      '-f','lavfi','-i','sine=frequency=330','-t','1','-c:v','libx264','-c:a','aac',path]);
    const source = readFileSync(path);
    for (const [ratio, width, height] of [['1:1',720,720],['9:16',720,1280],['16:9',1280,720]] as const) {
      writeFileSync(path, await fitSeedanceVideo(source, ratio, '720p'));
      const info = await probeVideoFile(path);
      assert.deepEqual([info.width, info.height, info.hasAudio], [width, height, true]);
      assert.ok(Math.abs(info.durationSec - 1) < 0.1);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('frame roles, middle frames, reference mode and supported lengths', () => {
  const refs = Array.from({ length: 10 }, (_, i) => ref + i);
  const referenceRoles = [{ url: refs[0], role: 'first_frame' }, { url: refs[1], role: 'last_frame' }];
  const model = 'kling-4.0/keyframe-to-video';
  const settings = { referenceCount: 10, usesFrames: true, durationSec: 5 };
  const n = normalizeMediaParams(model, settings);
  assert.equal(n.durationSec, 9);
  const input = buildKiePayload(n.def, { ...base, model, referenceRoles, durationSec: n.durationSec }, refs).body.input;
  assert.deepEqual(input, { prompt: base.prompt, resolution: '720p', duration: 9,
    first_frame_url: refs[0], last_frame_url: refs[1], keyframe_urls: refs.slice(2) });
  const veo = 'veo-3-1';
  assert.equal(normalizeMediaParams(veo, { durationSec: 4, referenceCount: 3 }).durationSec, 8);
  assert.equal((buildKiePayload(findModel(veo)!, { ...base, model: veo }, refs.slice(0,3))
    .body.input as { generation_type: string }).generation_type, 'REFERENCE_2_VIDEO');
  const omni = 'google/gemini-omni-flash-1-2';
  assert.equal(normalizeMediaParams(omni, { durationSec: 15, referenceCount: 2, usesFrames: true }).durationSec, 10);
  assert.equal(normalizeMediaParams(omni, { durationSec: 15, referenceCount: 2 }).durationSec, 15);
  for (const def of MODEL_CATALOG) {
    const urls = Array.from({ length: def.maxReferences }, (_, i) => ref + '?id=' + i);
    const { durationSec } = normalizeMediaParams(def.id, { referenceCount: urls.length });
    const body = buildKiePayload(def, { ...base, model: def.id, durationSec }, urls).body;
    for (const url of urls) assert.ok(JSON.stringify(body.input).includes(JSON.stringify(url)), def.id);
  }
});
