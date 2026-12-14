import { editorialCopy } from '@/lib/i18n/ui-extra';
import { type UseCaseSeoDef } from '@/lib/seo/catalog';
import type { draftPages } from './discovery';
import { createHash } from 'node:crypto';
import { z } from 'zod';

type Draft = ReturnType<typeof draftPages>[number];
export type PublishedSection = { target: string; heading: string; intro: string; example: string; guide?: UseCaseSeoDef };
export type Decision = {
  key: string; hash: string; title: string; href: string; status: 'live'|'held'|'withdrawn';
  reason: string; at: number; model: string; section?: PublishedSection;
};
export const fingerprint = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function prepareSection(d: Draft): PublishedSection {
  const {target,keyword:heading,intro,example} = d;
  const section: PublishedSection = {target,heading,intro,example};
  const slug = target.slice('/use-cases/'.length);
  if (!target.startsWith('/use-cases/') || !Object.hasOwn(editorialCopy,slug)) return section;
  const c = editorialCopy[slug as keyof typeof editorialCopy];
  const headline = heading[0].toUpperCase()+heading.slice(1);
  section.guide = {
    slug, verticals:[c.vertical], mediaType:'image', titleEn:headline+' | AIImageVideo', titleZh:c.zh,
    headlineEn:headline,headlineZh:c.zh, descriptionEn:intro,descriptionZh:c.intro,
    starterPromptEn:c.prompt,starterPromptZh:c.intro,stepsEn:[...c.steps],stepsZh:[...c.stepsZh],
    recommendedModelIds:['nano-banana-3','flux-3/klein','seedream/5-5'],
    faqs:[{qEn:c.question,aEn:c.answer,qZh:c.qZh,aZh:c.aZh}],
  };
  return section;
}

const verdict = z.object({
  index:z.number().int().nonnegative(), approve:z.boolean(), reason:z.string().trim().min(2).max(300),
}).strict();

export function readVerdicts(text:string, size:number) {
  const data = z.array(verdict).min(1).max(size).parse(JSON.parse(text.trim()
    .replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,'')));
  if (new Set(data.map(d=>d.index)).size !== data.length || data.some(d=>d.index>=size)) throw new Error('Ambiguous review');
  return data;
}

export function needsReview(hash:string, prior?: Pick<Decision,'status'|'hash'>) {
  return !prior || (prior.status!=='withdrawn' && prior.hash!==hash);
}
