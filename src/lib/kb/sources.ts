// Models are compatible Studio targets, not claims about the original generator.
export const feeds = [
  {
    repo: 'zenlee123/awesome-ai-image-prompts',
    filePath: 'README.md',
    model: 'flux-3/klein',
    license: 'CC0 1.0',
  },
  {
    repo: 'renoise-ai/awesome-gpt-image-2-5-prompts',
    filePath: 'README.md',
    model: 'gpt-image-2-6/flare',
    license: 'CC BY 4.0',
  },
  {
    repo: 'GLMImage/awesome-glm-image-prompts',
    filePath: 'prompts.json',
    model: 'seedream/5-5',
    license: 'CC BY 4.0',
  },
  {
    repo: 'pixexid/image-prompt-patterns',
    filePath: 'data/cases.json',
    model: 'gpt-image-2-6/economy',
    license: 'CC BY 4.0',
  },
  {
    repo: 'LichAmnesia/awesome-ad-video-prompts',
    filePath: 'README.md',
    model: 'veo-3-1',
    license: 'CC BY 4.0',
  },
  {
    repo: 'itgoyo/awesome-seedance-prompt',
    filePath: 'README.md',
    model: 'wan/3-0-video',
    license: 'CC BY 4.0',
  },
  ...['nature', 'camera-moves', 'anime', 'action'].map((topic) => ({
    repo: 'uniqaiapp/awesome-ai-video-prompts',
    filePath: `data/prompts/${topic}.json`,
    model: 'veo-3-1',
    license: 'CC BY 4.0',
  })),
];

export function interleave<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(item);
  }
  const output: T[] = [];
  for (let i = 0; output.length < items.length; i++) {
    for (const group of groups.values()) if (i < group.length) output.push(group[i]);
  }
  return output;
}
