import { AwsClient } from 'aws4fetch';
import crypto from 'crypto';
import { getRuntimeConfigs } from '@/lib/db';
import { safeFetchPublicBuffer } from '@/lib/security/ssrf';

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

  const endpoint = `https://${accountId}.r2.cloudflarestorage.com`;
  const cleanKey = params.key.replace(/^\/+/, '');
  const putUrl = `${endpoint}/${bucket}/${cleanKey}`;
  const bytes = params.body instanceof Buffer ? new Uint8Array(params.body) : params.body;

  const client = new AwsClient({
    accessKeyId,
    secretAccessKey,
    region: 'auto',
  });

  const res = await client.fetch(putUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': params.contentType || 'application/octet-stream',
      'Content-Disposition': 'inline',
      'Content-Length': String(bytes.byteLength),
    },
    body: bytes as BodyInit,
  });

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
  prefix?: string
): Promise<string> {
  const targetPrefix =
    prefix || (mediaType === 'video' ? 'v3/generated-videos' : 'v3/generated');
  const maxBytes = mediaType === 'video' ? 45 * 1024 * 1024 : 20 * 1024 * 1024;
  const timeoutMs = mediaType === 'video' ? 45_000 : 20_000;

  try {
    const { buffer, contentType: rawCt } = await safeFetchPublicBuffer(remoteUrl, {
      maxBytes,
      timeoutMs,
    });
    if (buffer.byteLength === 0) return remoteUrl;

    const contentType =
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

    const key = `${targetPrefix}/${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const uploaded = await uploadBufferToR2({
      body: new Uint8Array(buffer),
      key,
      contentType,
    });
    return uploaded.ok && uploaded.url ? uploaded.url : remoteUrl;
  } catch {
    return remoteUrl;
  }
}
