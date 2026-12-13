import { record } from '@/lib/ops/events';
import { expiredVideoKey } from './retention';
import { logSystemEvent } from '@/lib/telemetry';
import { AwsClient } from 'aws4fetch';
import crypto from 'crypto';
import { and, desc, eq } from 'drizzle-orm';
import { getDb, getRuntimeConfigs } from '@/lib/db';
import { aiTask } from '@/lib/db/schema';
import { safeFetchPublicBuffer } from '@/lib/security/ssrf';

export const R2_ACCOUNT_ID_RE = /^[a-z0-9][a-z0-9-]{0,62}$/i;
export const R2_BUCKET_NAME_RE = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;

export function validateR2Identifiers(accountId?: string | null, bucket?: string | null): {
  accountId: string;
  bucket: string;
} {
  const cleanAccount = (accountId || '').trim();
  const cleanBucket = (bucket || '').trim();
  if (!R2_ACCOUNT_ID_RE.test(cleanAccount)) {
    throw new Error('Invalid R2 account ID format');
  }
  if (!R2_BUCKET_NAME_RE.test(cleanBucket)) {
    throw new Error('Invalid R2 bucket name format');
  }
  return { accountId: cleanAccount, bucket: cleanBucket };
}

/**
 * Ensures user-supplied video URLs passed to FFmpeg endpoints belong either to our
 * configured R2 public domain or to a completed task owned by the authenticated user.
 */
export async function assertTrustedUserMediaUrl(rawUrl: string, userId: string): Promise<string> {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid media URL');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only HTTP(S) media URLs are allowed');
  }

  const configs = await getRuntimeConfigs();
  const publicDomain = (configs.r2_domain || '').trim().replace(/\/+$/, '');
  if (publicDomain) {
    try {
      const r2Origin = new URL(publicDomain).origin;
      if (parsed.origin === r2Origin) {
        return trimmed;
      }
    } catch {
      // Ignore malformed r2_domain
    }
  }

  // Fallback: verify the exact URL appears in one of the user's own recent video tasks
  const db = getDb();
  const recentTasks = await db
    .select({ taskResult: aiTask.taskResult })
    .from(aiTask)
    .where(and(eq(aiTask.userId, userId), eq(aiTask.mediaType, 'video')))
    .orderBy(desc(aiTask.createdAt))
    .limit(120);

  for (const row of recentTasks) {
    if (row.taskResult && row.taskResult.includes(trimmed)) {
      return trimmed;
    }
  }

  throw new Error('Only videos hosted in your studio library can be processed');
}

export async function uploadBufferToR2(params: {
  body: Uint8Array | Buffer;
  key: string;
  contentType: string;
}): Promise<{ ok: boolean; url?: string; error?: string }> {
  const configs = await getRuntimeConfigs();
  const accountId = configs.r2_account_id;
  const accessKeyId = configs.r2_access_key;
  const secretAccessKey = configs.r2_secret_key;
  const bucket = configs.r2_bucket_name;
  const publicDomain = (configs.r2_domain || '').replace(/\/+$/, '');

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    return { ok: false, error: 'R2 credentials not configured in config table' };
  }
  const safeR2 = validateR2Identifiers(accountId, bucket);

  const endpoint = `https://${safeR2.accountId}.r2.cloudflarestorage.com`;
  const cleanKey = params.key.replace(/^\/+/, '');
  const putUrl = `${endpoint}/${safeR2.bucket}/${cleanKey}`;
  const bytes = params.body;

  const client = new AwsClient({
    accessKeyId,
    secretAccessKey,
    region: 'auto',
  });

  const start = Date.now();
  const res = await client.fetch(putUrl, {
    method: 'PUT',
    signal: AbortSignal.timeout(90_000),
    headers: {
      'Content-Type': params.contentType || 'application/octet-stream',
      'Content-Disposition': 'inline',
      ...(cleanKey.startsWith('v3/retained/') ? { 'Cache-Control': 'private, no-store' } : {}),
      'Content-Length': String(bytes.byteLength),
    },
    body: bytes as BodyInit,
  });

  await record('service','R2',null,{ok:res.ok,ms:Date.now()-start,bytes:res.ok ? bytes.byteLength : 0});
  if (!res.ok) {
    return { ok: false, error: `R2 PUT failed: ${res.status} ${res.statusText}` };
  }

  return {
    ok: true,
    url: publicDomain ? `${publicDomain}/${cleanKey}` : putUrl,
  };
}

export async function mirrorRemoteImageToR2(
  remoteUrl: string,
  prefix = 'v3/generated'
): Promise<string> {
  return mirrorRemoteMediaToR2(remoteUrl, 'image', prefix);
}

export async function mirrorRemoteMediaToR2(
  remoteUrl: string,
  mediaType: 'image' | 'video',
  prefix?: string,
  fileId?: string,
  prepareVideo?: (body: Buffer) => Promise<Buffer>
): Promise<string> {
  const targetPrefix =
    prefix || (mediaType === 'video' ? 'v3/generated-videos' : 'v3/generated');
  const maxBytes = mediaType === 'video' ? 128 * 1024 * 1024 : 20 * 1024 * 1024;
  const timeoutMs = mediaType === 'video' ? 45_000 : 20_000;

  try {
    const { buffer, contentType: rawCt } = await safeFetchPublicBuffer(remoteUrl, {
      maxBytes,
      timeoutMs,
    });
    if (!buffer.byteLength) throw new Error('Empty media');

    const contentType = prepareVideo ? 'video/mp4' :
      rawCt && rawCt !== 'application/octet-stream'
        ? rawCt
        : mediaType === 'video'
          ? 'video/mp4'
          : 'image/png';
    const ext =
      mediaType === 'video'
        ? contentType.includes('webm')
          ? 'webm'
          : 'mp4'
        : contentType.includes('webp')
          ? 'webp'
          : contentType.includes('jpeg') || contentType.includes('jpg')
            ? 'jpg'
            : 'png';

    const key = targetPrefix + '/' + (fileId || crypto.randomUUID()) + '.' + ext;
    const uploaded = await uploadBufferToR2({
      body: prepareVideo ? await prepareVideo(buffer) : buffer,
      key,
      contentType,
    });
    if (!uploaded.ok || !uploaded.url) throw new Error(uploaded.error || 'R2 upload failed');
    return uploaded.url;
  } catch (error) {
    await logSystemEvent({ source: 'r2-mirror', level: 'error', message:
      error instanceof Error ? error.message : 'Media copy failed', meta: { fileId, mediaType } });
    // Studio tasks stay open for a retry. Optional image imports may use the source.
    if (fileId) throw error;
    return remoteUrl;
  }
}

// Sorted expiry prefixes keep cleanup bounded, including abandoned uploads.
// Never list or delete outside the V3 retained-video prefix.
export async function purgeExpiredVideos(now = Date.now(), config?: Record<string, string>) {
  const c = config ?? await getRuntimeConfigs();
  if (!c.r2_bucket_name) return 0;
  const safeR2 = validateR2Identifiers(c.r2_account_id, c.r2_bucket_name);
  const client = new AwsClient({ accessKeyId: c.r2_access_key,
    secretAccessKey: c.r2_secret_key, region: 'auto', service: 's3' });
  const base = `https://${safeR2.accountId}.r2.cloudflarestorage.com/${safeR2.bucket}`;
  const list = await client.fetch(base + '?list-type=2&prefix=v3%2Fretained%2F&max-keys=1000', { signal: AbortSignal.timeout(30_000) });
  if (!list.ok) throw new Error('R2 list HTTP ' + list.status);
  const xml = await list.text();
  const keys = Array.from(xml.matchAll(/<Key>([^<]+)<\/Key>/g), m => m[1])
    .filter(key => expiredVideoKey(key, now));
  let failures = 0;
  for (let i = 0; i < keys.length; i += 5) {
    await Promise.all(keys.slice(i, i + 5).map(async key => {
      const res = await client.fetch(base + '/' + key, { method: 'DELETE', signal: AbortSignal.timeout(15_000) });
      if (!res.ok && res.status !== 404) failures++;
    }));
  }
  if (failures) throw new Error('R2 deletes failed: ' + failures);
  return keys.length;
}
