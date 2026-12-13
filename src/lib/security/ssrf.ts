import dns from 'dns/promises';
import net from 'net';

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isPrivateIp(rawIp: string): boolean {
  const ip = rawIp.replace(/^\[|\]$/g, '').toLowerCase();
  if (net.isIPv4(ip)) return isPrivateIpv4(ip);
  if (net.isIPv6(ip)) {
    if (ip === '::1' || ip === '::' || ip === '0:0:0:0:0:0:0:1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // Unique local
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true; // Link-local
    }
    if (ip.startsWith('ff')) return true; // Multicast
    // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice('::ffff:'.length);
      if (net.isIPv4(mapped)) return isPrivateIpv4(mapped);
      return true;
    }
    return false;
  }
  return true;
}

export async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid URL');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only HTTP(S) URLs are allowed');
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('Private or internal host is blocked');
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error('Private or internal IP address is blocked');
    }
    return parsed;
  }

  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await dns.lookup(host, { all: true });
  } catch {
    throw new Error('Unable to resolve target host');
  }
  if (!addresses || addresses.length === 0) {
    throw new Error('Unable to resolve target host');
  }
  for (const addr of addresses) {
    if (isPrivateIp(addr.address)) {
      throw new Error('Target host resolves to a private network address');
    }
  }
  return parsed;
}

/**
 * Fetches a remote public URL safely:
 * - Validates DNS & IP ranges on the initial URL AND every HTTP redirect hop
 * - Streams body with a hard byte cap to prevent OOM from chunked/huge payloads
 */
export async function safeFetchPublicBuffer(
  rawUrl: string,
  options: {
    maxBytes: number;
    timeoutMs: number;
    headers?: Record<string, string>;
    maxRedirects?: number;
  }
): Promise<{
  buffer: Buffer;
  contentType: string;
  finalUrl: string;
  status: number;
}> {
  const maxRedirects = options.maxRedirects ?? 4;
  let currentUrl = rawUrl;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const safeUrl = await assertSafePublicUrl(currentUrl);
    const res = await fetch(safeUrl.toString(), {
      method: 'GET',
      headers: options.headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(options.timeoutMs),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        throw new Error(`Redirect (${res.status}) missing Location header`);
      }
      currentUrl = new URL(location, safeUrl).toString();
      continue;
    }

    if (!res.ok) {
      throw new Error(`Upstream HTTP ${res.status}`);
    }

    const declaredLen = Number(res.headers.get('content-length') || 0);
    if (declaredLen > options.maxBytes) {
      throw new Error(`Remote file exceeds ${(options.maxBytes / (1024 * 1024)).toFixed(0)} MB limit`);
    }

    const reader = res.body?.getReader();
    if (!reader) {
      const arr = new Uint8Array(await res.arrayBuffer());
      if (arr.byteLength > options.maxBytes) {
        throw new Error(`Remote file exceeds ${(options.maxBytes / (1024 * 1024)).toFixed(0)} MB limit`);
      }
      return {
        buffer: Buffer.from(arr),
        contentType: res.headers.get('content-type') || 'application/octet-stream',
        finalUrl: safeUrl.toString(),
        status: res.status,
      };
    }

    const chunks: Uint8Array[] = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        received += value.byteLength;
        if (received > options.maxBytes) {
          await reader.cancel().catch(() => {});
          throw new Error(`Remote file exceeds ${(options.maxBytes / (1024 * 1024)).toFixed(0)} MB limit`);
        }
        chunks.push(value);
      }
    }

    return {
      buffer: Buffer.concat(chunks.map((c) => Buffer.from(c))),
      contentType: res.headers.get('content-type') || 'application/octet-stream',
      finalUrl: safeUrl.toString(),
      status: res.status,
    };
  }

  throw new Error('Too many redirects');
}
