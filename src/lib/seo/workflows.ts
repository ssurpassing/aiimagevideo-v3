// Only named templates are accepted. Never send draft text through the URL.
export const workflows = {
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
