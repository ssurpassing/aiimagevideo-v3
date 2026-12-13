import { workflows, isWorkflow } from '../src/lib/seo/workflows';
import { studioText } from '../src/lib/i18n/ui-extra';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import config from '../next.config';
import paths from '../src/lib/seo/guide-paths.json';
import { MODEL_CATALOG } from '../src/lib/ai/model-catalog';
import { getModelSlug, USE_CASE_CATALOG } from '../src/lib/seo/catalog';

test('all static guides resolve without shadowing Studio, API or new model routes', async () => {
  const rules = await config.rewrites!();
  assert.ok(!Array.isArray(rules) && rules.afterFiles);
  const patterns = rules.afterFiles.map(rule => new RegExp('^' + rule.source.replace(':slug', '') + '$'));
  const matches = (path: string) => patterns.some(re => re.test(path));
  const native = ['/', '/pricing', '/models', '/studio', '/assets', '/admin', '/sign-in',
    '/api/generate', '/api/auth/callback/google', '/api/payment/notify/stripe',
    ...MODEL_CATALOG.map(m => '/models/' + getModelSlug(m.id))];
  for (const path of native) assert.equal(matches(path), false, path);
  assert.equal(paths.length, new Set(paths).size);
  for (const path of paths) assert.ok(matches(path), path);
});

test('guides preserve canonical URLs, use only static media, and direct generation to Studio', () => {
  const known = new Set([...paths, ...USE_CASE_CATALOG.map(uc => '/use-cases/' + uc.slug), '/', '/pricing', '/studio', '/models', '/playbooks',
    ...MODEL_CATALOG.map(m => '/models/' + getModelSlug(m.id))]);
  for (const path of paths) {
    const source = readFileSync('public/guide-pages' + path + '.html', 'utf8');
    assert.ok(source.includes('rel="canonical" href="https://aiimagevideo.io' + path + '"'), path);
    assert.match(source, /<h1>[^<]+<\/h1>/, path);
    assert.doesNotMatch(source, /<(script|button|form|input|textarea|iframe)\b|\b(?:src|href)="(?:\/_next|\/api\/|javascript:)|\.supabase\.co|\.vercel\.app/i, path);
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
    assert.ok(MODEL_CATALOG.some(m => m.id === preset.model), key);
    for (const locale of ['zh','en','es','ja','ko','fr'] as const)
      assert.ok(studioText(locale, preset.prompt)?.length > 8, key);
    if (key.startsWith('use-cases/')) {
      assert.ok(USE_CASE_CATALOG.some(uc => 'use-cases/' + uc.slug === key), key);
    } else {
      const html = readFileSync('public/guide-pages/' + key + '.html','utf8');
      assert.ok(html.includes('href="/studio?brief=' + key + '"'), key);
      assert.ok(!html.includes('mission='), key);
    }
  }
});
