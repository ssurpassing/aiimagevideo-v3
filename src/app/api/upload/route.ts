import crypto from 'crypto';
import { getCurrentUser } from '@/lib/auth';
import { uploadBufferToR2 } from '@/lib/storage/r2';
import { checkRateLimit } from '@/lib/security/rate-limit';

function detectSafeImageFormat(
  bytes: Uint8Array
): { ext: string; contentType: string } | null {
  if (bytes.byteLength < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', contentType: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ext: 'png', contentType: 'image/png' };
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: 'webp', contentType: 'image/webp' };
  }
  // GIF87a / GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return { ext: 'gif', contentType: 'image/gif' };
  }
  return null;
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      { error: 'Sign in required to upload reference images' },
      { status: 401 }
    );
  }

  const rl = checkRateLimit(`upload:${user.id}`, { maxRequests: 30, windowMs: 60_000 });
  if (!rl.allowed) {
    return Response.json(
      { error: 'Too many uploads. Please wait a moment.' },
      { status: 429 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return Response.json({ error: 'No image file provided' }, { status: 400 });
    }
    if (file.size === 0 || file.size > 10 * 1024 * 1024) {
      return Response.json(
        { error: 'Image must be between 1 byte and 10MB' },
        { status: 400 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const detected = detectSafeImageFormat(bytes);
    if (!detected) {
      return Response.json(
        { error: 'Only JPEG, PNG, WebP, or GIF image files are allowed.' },
        { status: 400 }
      );
    }

    const key = `v3/uploads/${user.id.slice(0, 8)}/${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${detected.ext}`;

    const res = await uploadBufferToR2({
      body: bytes,
      key,
      contentType: detected.contentType,
    });

    if (!res.ok || !res.url) {
      return Response.json({ error: res.error || 'Upload failed' }, { status: 500 });
    }

    return Response.json({ url: res.url, key });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Upload failed' },
      { status: 500 }
    );
  }
}
