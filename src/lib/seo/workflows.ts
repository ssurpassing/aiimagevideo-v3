// Only named templates are accepted. Never send draft text through the URL.
export const industryWorkflows = {
  'use-cases/skincare-product-photography': {
    store: 'skincare',
    model: 'nano-banana-3',
    prompt: 'skinPhoto',
    motion: 'skinFilm',
    image: 'https://r2.aiimagevideo.io/v3/playbooks/image/09073d97a8e0bfe85a8d13c0.webp',
    example: 'frost-glass-serum-condensation-macro-09073d',
  },
  'use-cases/jewelry-product-photography': {
    store: 'jewelry',
    model: 'nano-banana-3',
    prompt: 'jewelPhoto',
    motion: 'jewelFilm',
    image: '/playbooks/pearl-ring.svg',
    example: null,
  },
  'use-cases/3d-hardware-product-renders': {
    store: 'hardware',
    model: 'nano-banana-3',
    prompt: 'techPhoto',
    motion: 'techFilm',
    image: 'https://r2.aiimagevideo.io/v3/playbooks/image/f328ed2ac489f413ac2f0ca1.webp',
    example: 'earbuds-exploded-view-levitation-f328ed',
  },
} as const;

export const motionModel = 'bytedance/seedance-v1-pro-fast';
export function industryFor(key: string) {
  return Object.hasOwn(industryWorkflows, key)
    ? industryWorkflows[key as keyof typeof industryWorkflows]
    : undefined;
}

export const workflows = {
  ...industryWorkflows,
  'grok-ai-generator': { model: 'grok-imagine-video-1-5-preview', prompt: 'commercial0' },
  'generated/gpt-image-2-poster-generator': { model: 'gpt-image-2-6/economy', prompt: 'commercial1' },
  'ai-product-image-generator': { model: 'nano-banana-3', prompt: 'commercial2' },
  'ai-product-video-generator': { model: 'veo-3-1', prompt: 'commercial3' },
  'product-image-to-video': { model: 'bytedance/seedance-v1-pro-fast', prompt: 'commercial4' },
  'use-cases/amazon-listing-image-generator': { model: 'nano-banana-3', prompt: 'commercial5' },
  'use-cases/shopify-product-photography': { model: 'nano-banana-3', prompt: 'commercial6' },
  'use-cases/ai-commercial-video-ads': { model: 'veo-3-1', prompt: 'commercial7' },
  'es/grok-ai-generator': { model: 'grok-imagine-video-1-5-preview', prompt: 'commercial0' },
} as const;

export type WorkflowKey = keyof typeof workflows;

export function isWorkflow(key: unknown): key is WorkflowKey {
  return typeof key === 'string' && Object.hasOwn(workflows, key);
}

export function resolveBrief(key: unknown, shot?: string) {
  if (!isWorkflow(key)) return;
  const preset = workflows[key];
  if (shot === 'motion' && 'motion' in preset) {
    return { model: motionModel, prompt: preset.motion, href: '/studio?brief=' + key + '&shot=motion' };
  }
  return { model: preset.model, prompt: preset.prompt, href: '/studio?brief=' + key };
}

export function briefSubject(key: string, shot: string | null) {
  return shot === 'motion' && industryFor(key) ? key + '/motion' : key;
}

export function validBriefSubject(subject: string) {
  return isWorkflow(subject) || (subject.endsWith('/motion') && !!industryFor(subject.slice(0, -7)));
}
