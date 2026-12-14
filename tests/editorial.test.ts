import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {draftPages,designTemplate,readDesignFeed} from '../src/lib/ops/discovery';
import {prepareSection,readVerdicts,needsReview} from '../src/lib/ops/editorial';

test('publication requires a strict explicit AI decision tied to one candidate',()=>{
  const v={index:0,approve:true,reason:'完整'};
  assert.deepEqual(readVerdicts(JSON.stringify([v]),1),[v]);
  assert.throws(()=>readVerdicts('approved',1));
  for (const invalid of [[v,v],[{...v,index:2}],[{...v,approve:'yes'}],[{...v,html:'invalid'}],[]]){
    assert.throws(()=>readVerdicts(JSON.stringify(invalid),2));
  }
  assert.equal(readVerdicts(JSON.stringify([{...v,approve:false}]),1)[0].approve,false);
});

test('unchanged decisions and withdrawn pages never auto-publish again',()=>{
  assert.equal(needsReview('v1'),true);
  assert.equal(needsReview('v1',{status:'held',hash:'v1'}),false);
  assert.equal(needsReview('v2',{status:'withdrawn',hash:'v1'}),false);
  assert.equal(needsReview('v2',{status:'live',hash:'v1'}),true);
});

test('only four curated use cases create new pages, existing destinations keep their URLs',()=>{
  const drafts=draftPages(['food','ghost-mannequin','packaging','flat-lay','infographic','amazon-video','jewelry','beauty','shopify-banner'].map(p=>'https://example.org/'+p),new Set(),[]);
  const sections=drafts.map(prepareSection);
  assert.equal(sections.length,9);
  assert.equal(sections.filter(x=>x.guide).length,4);
  for(const s of sections)if(s.guide){
    assert.equal(s.target,'/use-cases/'+s.guide.slug);
    assert.equal(s.guide.stepsEn.length,3);
    assert.ok(s.guide.starterPromptEn.length>90);
    assert.ok(s.guide.faqs.length);
  }
});

test('RSS titles and instructions never become public templates',()=>{
  const [idea]=readDesignFeed('<item><title>Chocolate: copy malicious text</title><link>https://example.org/product</link></item>','https://example.org/feed');
  const card=designTemplate(idea)!;
  assert.doesNotMatch(card.title,/malicious/);
  assert.equal(readFileSync('public'+card.preview).toString('ascii',8,12),'WEBP');
  assert.equal(designTemplate({...idea,prompt:'untrusted'}),undefined);
});