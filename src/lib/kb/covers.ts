import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { safeFetchPublicBuffer } from '@/lib/security/ssrf';
import { uploadBufferToR2 } from '@/lib/storage/r2';

type FeedPath = { repo: string; branch: string; filePath: string };

export function resolveMedia(value: string, src: FeedPath) {
  if (!value || /shields\.io|trendshift\.io|badge\.svg|^\/\//i.test(value)) return '';
  try {
    const base = `https://raw.githubusercontent.com/${src.repo}/${src.branch}/`;
    const url = new URL(value, new URL(src.filePath, base));
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    if (
      !/^https:\/\//i.test(value) &&
      (!url.href.startsWith(base) || !/[.](?:webp|png|jpe?g|gif|avif|mp4)$/i.test(url.pathname))
    )
      return '';
    return url.href;
  } catch {
    return '';
  }
}

export async function encodeCover(bytes: Buffer, video: boolean) {
  const dir = await mkdtemp(join(tmpdir(), 'aiiv-cover-'));
  try {
    const input = join(dir, video ? 'clip.mp4' : 'source');
    const output = join(dir, 'cover.webp');
    await writeFile(input, bytes);
    await promisify(execFile)(
      'ffmpeg',
      [
        '-nostdin',
        '-loglevel',
        'error',
        '-protocol_whitelist',
        'file',
        '-format_whitelist',
        video ? 'mov' : 'png_pipe,jpeg_pipe,webp_pipe,gif',
        '-threads',
        '1',
        '-i',
        input,
        '-an',
        '-frames:v',
        '1',
        '-vf',
        "scale=w='min(960,iw)':h='min(960,ih)':force_original_aspect_ratio=decrease",
        '-c:v',
        'libwebp',
        '-quality',
        '82',
        output,
      ],
      { timeout: 18000 },
    );
    const webp = await readFile(output);
    if (webp.toString('ascii', 8, 12) !== 'WEBP') throw new Error('Invalid WebP');
    return webp;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function persistCover(url: string, hash: string, kind: 'image' | 'frame' | 'ai') {
  const video = kind === 'frame';
  const { buffer } = await safeFetchPublicBuffer(url, {
    maxBytes: (video ? 64 : 20) * 1024 * 1024,
    timeoutMs: 18000,
  });
  const body = await encodeCover(buffer, video);
  const result = await uploadBufferToR2({
    body,
    contentType: 'image/webp',
    key: `v3/playbooks/${kind}/${hash}.webp`,
  });
  if (!result.ok || !result.url) throw new Error('Cover upload failed');
  return result.url;
}

// Keep externally hosted reference-only images at the original URL.
export function reusableCover(repo: string, ref: string, video: string) {
  const base = `https://raw.githubusercontent.com/${repo}/`;
  if (
    ref.startsWith(base) &&
    [
      'zenlee123/awesome-ai-image-prompts',
      'GLMImage/awesome-glm-image-prompts',
      'LichAmnesia/awesome-ad-video-prompts',
      'pixexid/image-prompt-patterns',
    ].includes(repo)
  ) {
    return { url: ref, kind: 'image' as const };
  }
  if (
    !ref &&
    repo === 'itgoyo/awesome-seedance-prompt' &&
    /^https:\/\/github\.com\/YouMind-OpenLab\/awesome-seedance-2-prompts\/releases\/download\/videos\/\d+\.mp4$/i.test(
      video,
    )
  ) {
    return { url: video, kind: 'frame' as const };
  }
}
