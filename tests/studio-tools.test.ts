import test from 'node:test';
import assert from 'node:assert/strict';
import { conversationOnly, readyPrompt, singleOutput } from '../src/lib/ai/conversation';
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

test('archive verified source images and retain their attribution', () => {
  const repo = 'pixexid/image-prompt-patterns';
  const slug = 'spring-ridge-walk-leaf-collage-slice-1d5e0d44';
  const original = `https://media.pixexid.com/${slug}/f54c86140516/original.webp`;
  const [entry] = parseFeed(
    JSON.stringify([{
      title: 'Spring Ridge',
      exact_prompt: 'A small rowboat floating on a lake, morning mist and dramatic lighting in a forest.',
      image_urls: { original, 1024: original.replace('original', '1024') },
    }]),
    { repo, branch: 'main', filePath: 'data/cases.json', mediaType: 'image' },
  );
  assert.deepEqual(entry.cover, { url: original, kind: 'image' });
  assert.equal(entry.sourceAuthor, '@unreal');
  assert.equal(entry.sourceUrl, `https://pixexid.com/i/${slug}`);
  assert.equal(reusableCover(repo, original.replace(slug, 'unknown'), ''), undefined);
  const attachment = 'https://github.com/user-attachments/assets/598b540a-ffd1-4609-b11b-fb786a436475';
  assert.equal(reusableCover('ZeroLu/awesome-nanobanana-pro', attachment, '')?.kind, 'image');
  assert.equal(reusableCover('other/repo', attachment, ''), undefined);
});

test('one yacht commercial is one output, even with camera moves and reference photos', () => {
  const brief = '使用上传的参考图片，制作一部高端电影级游艇广告片。海浪与阳光反射，三个镜头，竖屏格式为9:16。禁止添加人物、文字和水印。';
  assert.deepEqual(singleOutput(brief), { mediaType: 'video', ratio: '9:16' });
  assert.equal(singleOutput('生成一张产品海报，4：5')?.ratio, '4:5');
  assert.equal(singleOutput('Make one cinematic yacht commercial, 9:16')?.mediaType, 'video');
  for (const text of ['选第一个视频', '一部广告片，给我三套方案', '一张海报和一条视频', '1', '三条视频']) {
    assert.equal(singleOutput(text), undefined, text);
  }
  assert.equal(conversationOnly('制作一部游艇广告片需要多少积分？'), true);
});

test('ready production prompts keep exact copy and negatives with only line breaks added', () => {
  const text = '使用上传的参考图片，制作一部高端电影级游艇广告片。海浪与阳光反射，8秒，竖屏9:16。追求照片级真实感。禁止添加人物、文字和水印。';
  const draft = readyPrompt(text);
  assert.equal(draft?.prompt, text.replace(/。(?!$)/g, '。\n'));
  assert.equal(draft?.mediaType, 'video');
  assert.equal(draft?.durationSec, 8);
  assert.equal(draft?.ratio, '9:16');
  assert.equal(readyPrompt('生成一张白底红色运动鞋主图')?.mediaType, 'image');
  assert.equal(readyPrompt('制作一张海报，文案是“今天。明天。”，4:5')?.prompt, '制作一张海报，文案是“今天。明天。”，4:5');
  assert.equal(readyPrompt('A photo of a red shoe. White background. No text.')?.prompt, 'A photo of a red shoe.\nWhite background.\nNo text.');
});

test('planning and questions are not reduced to a formatted draft', () => {
  for (const text of ['1', '做一条视频', '制作一部广告片，9:16，先讨论一下', '游艇视频，9:16，帮我做分镜',
    '生成三张产品海报，4:5', '一张海报和一条视频，白底', '短片，9:16，多少钱？', 'Compare two product photos, 4:5',
    'Research a yacht video, 9:16', 'I want three videos, 16:9']) {
    assert.equal(readyPrompt(text), undefined, text);
  }
});
