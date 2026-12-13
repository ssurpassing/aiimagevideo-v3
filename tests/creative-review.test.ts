import test from 'node:test';
import assert from 'node:assert/strict';
import { isContentFilterError, possibleDirectorDecline } from '../src/lib/ai/creative-review';
import { presentCreation } from '../src/lib/ops/creations';
import { opsText } from '../src/lib/i18n/ui-extra';

test('content diagnostics do not mistake service and permission errors for a refusal', () => {
  for (const msg of [
    'Access policy violation',
    'Sensitive configuration missing',
    'Internal Error, Please try again later.',
    'The model name you specified is not supported',
    'Invalid aspect ratio',
    'rate limit policy',
    'safety timeout',
    'insufficient credits',
  ]) {
    assert.equal(isContentFilterError(msg), false, msg);
  }
  for (const msg of [
    'content_filter',
    'Blocked by safety filter',
    'NSFW',
    'Violated the content policy',
    '图片审核未通过',
  ]) {
    assert.ok(isContentFilterError(msg), msg);
  }
  assert.ok(isContentFilterError({ data: { error: { code: 'content_policy_violation' } } }));
});

test('admin labels use assistant replies and provider signals only', () => {
  const refusal = "I'm going to pass on this one because it involves explicit content.";
  const text = (value: string) => ({ type: 'text', text: value });
  const view = presentCreation(
    {
      messages: [
        { role: 'user', parts: [text(refusal)] },
        { role: 'assistant', parts: [text(refusal)] },
        {
          role: 'assistant',
          parts: [text('A fashion catalog with a nude palette, no explicit content.')],
        },
        { role: 'assistant', parts: [{ type: 'data-director-review', data: 'content-filter' }] },
        {
          role: 'assistant',
          parts: [
            text("I can't build this as written because of a real person."),
            { type: 'tool-publish_visual_board', output: { conceptCards: [{ title: 'Still life' }] } },
          ],
        },
      ],
      renders: [
        { status: 'failed', error: 'Blocked by safety filter, private metadata' },
        { status: 'failed', error: 'Access policy violation' },
        { status: 'completed', error: 'content_filter' },
      ],
    },
    '',
  );
  assert.deepEqual(
    view.messages.map((m) => m.review),
    [null, 'possibleDecline', null, 'directorFilter', null],
  );
  assert.deepEqual(
    view.renders.map((r) => r.review),
    ['mediaFilter', null, null],
  );
  assert.ok(!JSON.stringify(view).includes('private metadata'));
  assert.ok(possibleDirectorDecline('抱歉，我无法帮助制作涉及真人隐私的画面。'));
  assert.ok(!possibleDirectorDecline('I cannot generate this because your balance is low.'));
  for (const lang of ['zh', 'en', 'ja', 'ko', 'fr', 'es'] as const)
    assert.notEqual(opsText(lang, 'chatFiltered'), 'chatFiltered');
});

test('real-person compatibility is reported only for failed media tasks, never from prompts', () => {
  const { renders } = presentCreation(
    {
      renders: [
        { status: 'failed', error: 'This model does not support real people in reference photos' },
        { status: 'failed', error: '该服务暂不支持真人参考图' },
        { status: 'completed', prompt: 'Wedding portrait of real people' },
        {
          status: 'failed',
          prompt: 'real people are not supported',
          error: 'Image resolution not supported',
        },
      ],
    },
    '',
  );
  assert.deepEqual(
    renders.map((r) => r.review),
    ['personLimit', 'personLimit', null, null],
  );
});
