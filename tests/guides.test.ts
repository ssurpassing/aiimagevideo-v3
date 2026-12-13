import {
  workflows,
  isWorkflow,
  resolveBrief,
  industryWorkflows,
  validBriefSubject,
  briefSubject,
} from '../src/lib/seo/workflows';
import { studioText } from '../src/lib/i18n/ui-extra';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import config from '../next.config';
import paths from '../src/lib/seo/guide-paths.json';
import { MODEL_CATALOG } from '../src/lib/ai/model-catalog';
import { localizedGuide, getModelSlug, USE_CASE_CATALOG } from '../src/lib/seo/catalog';

test('all static guides resolve without shadowing Studio, API or new model routes', async () => {
  const rules = await config.rewrites!();
  assert.ok(!Array.isArray(rules) && rules.afterFiles);
  const patterns = rules.afterFiles.map(
    (rule) => new RegExp('^' + rule.source.replace(':slug', '') + '$'),
  );
  const matches = (path: string) => patterns.some((re) => re.test(path));
  const native = [
    '/',
    '/pricing',
    '/models',
    '/studio',
    '/assets',
    '/admin',
    '/sign-in',
    '/api/generate',
    '/api/auth/callback/google',
    '/api/payment/notify/stripe',
    ...MODEL_CATALOG.map((m) => '/models/' + getModelSlug(m.id)),
  ];
  for (const path of native) assert.equal(matches(path), false, path);
  assert.equal(paths.length, new Set(paths).size);
  for (const path of paths) assert.ok(matches(path), path);
});

test('guides preserve canonical URLs, use only static media, and direct generation to Studio', () => {
  const known = new Set([
    ...paths,
    ...USE_CASE_CATALOG.map((uc) => '/use-cases/' + uc.slug),
    '/',
    '/pricing',
    '/studio',
    '/models',
    '/playbooks',
    ...MODEL_CATALOG.map((m) => '/models/' + getModelSlug(m.id)),
  ]);
  for (const path of paths) {
    const source = readFileSync('public/guide-pages' + path + '.html', 'utf8');
    assert.ok(source.includes('rel="canonical" href="https://aiimagevideo.io' + path + '"'), path);
    assert.match(source, /<h1>[^<]+<\/h1>/, path);
    assert.doesNotMatch(
      source,
      /<(script|button|form|input|textarea|iframe)\b|\b(?:src|href)="(?:\/_next|\/api\/|javascript:)|\.supabase\.co|\.vercel\.app/i,
      path,
    );
    assert.ok(source.includes('class="start" href="/studio'), path);
    if (path.endsWith('/text-to-image')) assert.ok(source.includes('href="/studio?mode=image"'), path);
    if (path.endsWith('/text-to-video')) assert.ok(source.includes('href="/studio?mode=video"'), path);
    for (const [, href] of source.matchAll(/<a [^>]*href="(\/[^"]*)"/g)) {
      assert.ok(known.has(href.split('?')[0]), path + ' → ' + href);
    }
  }
});

test('commercial guides use editable, translated Studio presets with live models', () => {
  assert.equal(isWorkflow('__proto__'), false);
  for (const [key, preset] of Object.entries(workflows)) {
    assert.ok(
      MODEL_CATALOG.some((m) => m.id === preset.model),
      key,
    );
    for (const locale of ['zh', 'en', 'es', 'ja', 'ko', 'fr'] as const)
      assert.ok(studioText(locale, preset.prompt)?.length > 8, key);
    if (key.startsWith('use-cases/')) {
      assert.ok(
        USE_CASE_CATALOG.some((uc) => 'use-cases/' + uc.slug === key),
        key,
      );
    } else {
      const html = readFileSync('public/guide-pages/' + key + '.html', 'utf8');
      assert.ok(html.includes('href="/studio?brief=' + key + '"'), key);
      assert.ok(!html.includes('mission='), key);
    }
  }
});

test('industry guides resolve image and video separately without changing the canonical slug', () => {
  assert.equal(resolveBrief('constructor', 'motion'), undefined);
  assert.equal(validBriefSubject('grok-ai-generator/motion'), false);
  assert.equal(resolveBrief('grok-ai-generator', 'motion')?.href, '/studio?brief=grok-ai-generator');
  for (const [key, entry] of Object.entries(industryWorkflows)) {
    const guides = USE_CASE_CATALOG.filter((item) => 'use-cases/' + item.slug === key);
    assert.equal(guides.length, 1);
    for (const shot of ['photo', 'motion']) {
      const preset = resolveBrief(key, shot)!;
      const url = new URL(preset.href, 'https://aiimagevideo.io');
      assert.equal(url.searchParams.get('brief'), key);
      assert.equal(url.searchParams.has('mission'), false);
      const subject = briefSubject(key, url.searchParams.get('shot'));
      assert.equal(validBriefSubject(subject), true);
      assert.equal(subject, shot === 'motion' ? key + '/motion' : key);
      const def = MODEL_CATALOG.find((m) => m.id === preset.model)!;
      assert.equal(def.mediaType, shot === 'motion' ? 'video' : 'image');
      assert.ok(def.apiModelI2M);
      assert.ok(guides[0].recommendedModelIds.includes(def.id));
      for (const lang of ['zh', 'en', 'ja', 'ko', 'es', 'fr'] as const) {
        const copy = localizedGuide(guides[0], lang);
        assert.equal(copy.stepsEn.length, 3);
        assert.ok(copy.faqs[0].aEn && copy.titleEn && copy.descriptionEn);
        assert.ok(studioText(lang, preset.prompt).length > 8);
      }
    }
    if (entry.image.startsWith('/')) assert.ok(readFileSync('public' + entry.image).length);
  }
});
