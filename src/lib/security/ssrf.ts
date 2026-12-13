import dns from 'dns/promises';
import fs from 'fs/promises';
import { createWriteStream } from 'fs';
import net from 'net';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';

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

function expandIpv6(rawIp: string): number[] | null {
  let ip = rawIp.toLowerCase();
  // Convert trailing dotted IPv4 segment (e.g. ::ffff:127.0.0.1 or ::127.0.0.1) into two 16-bit groups
  const lastColon = ip.lastIndexOf(':');
  if (lastColon !== -1 && ip.slice(lastColon + 1).includes('.')) {
    const v4 = ip.slice(lastColon + 1).split('.').map(Number);
    if (v4.length !== 4 || v4.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return null;
    }
    const hi = ((v4[0] << 8) | v4[1]).toString(16);
    const lo = ((v4[2] << 8) | v4[3]).toString(16);
    ip = `${ip.slice(0, lastColon)}:${hi}:${lo}`;
  }
  const halves = ip.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - (left.length + right.length);
  if (halves.length === 1 && missing !== 0) return null;
  if (halves.length === 2 && missing < 0) return null;
  const parts = [...left, ...Array(Math.max(0, missing)).fill('0'), ...right];
  if (parts.length !== 8) return null;
  const groups = parts.map((p) => parseInt(p, 16));
  if (groups.some((n) => !Number.isInteger(n) || n < 0 || n > 0xffff)) return null;
  return groups;
}

function ipv4FromTwoGroups(hi: number, lo: number): string {
  return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
}

export function isPrivateIp(rawIp: string): boolean {
  const ip = rawIp.replace(/^\[|\]$/g, '').split('%')[0].toLowerCase();
  if (net.isIPv4(ip)) return isPrivateIpv4(ip);
  if (net.isIPv6(ip)) {
    const g = expandIpv6(ip);
    if (!g) return true;
    const allZero6 = g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0;
    // :: (unspecified) and ::1 (loopback)
    if (allZero6 && g[6] === 0 && (g[7] === 0 || g[7] === 1)) return true;
    // IPv4-compatible IPv6 ::/96 (e.g. ::127.0.0.1 / ::7f00:1)
    if (allZero6) return true;
    // IPv4-mapped ::ffff:0:0/96
    if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0xffff) {
      return isPrivateIpv4(ipv4FromTwoGroups(g[6], g[7]));
    }
    // IPv4-translated ::ffff:0:0:0/96
    if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0xffff && g[5] === 0) {
      return isPrivateIpv4(ipv4FromTwoGroups(g[6], g[7]));
    }
    // Well-known NAT64 prefix 64:ff9b::/96 & local-use 64:ff9b:1::/48
    if (g[0] === 0x0064 && g[1] === 0xff9b) {
      if (g[2] === 0x0001) return true;
      if (g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0) {
        return isPrivateIpv4(ipv4FromTwoGroups(g[6], g[7]));
      }
    }
    // Discard-only 100::/64
    if (g[0] === 0x0100 && g[1] === 0 && g[2] === 0 && g[3] === 0) return true;
    // Unique local fc00::/7
    if ((g[0] & 0xfe00) === 0xfc00) return true;
    // Link-local fe80::/10 & site-local fec0::/10
    if ((g[0] & 0xffc0) === 0xfe80 || (g[0] & 0xffc0) === 0xfec0) return true;
    // Multicast ff00::/8
    if ((g[0] & 0xff00) === 0xff00) return true;
    // Documentation 2001:db8::/32
    if (g[0] === 0x2001 && g[1] === 0x0db8) return true;
    // 6to4 2002::/16 embedding a private IPv4
    if (g[0] === 0x2002 && isPrivateIpv4(ipv4FromTwoGroups(g[1], g[2]))) return true;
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

export async function assertSafeHttpsPublicUrl(rawUrl: string): Promise<URL> {
  const parsed = await assertSafePublicUrl(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS URLs are allowed');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Embedded credentials in URL are not allowed');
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
      buffer: Buffer.concat(chunks, received),
      contentType: res.headers.get('content-type') || 'application/octet-stream',
      finalUrl: safeUrl.toString(),
      status: res.status,
    };
  }

  throw new Error('Too many redirects');
}

/**
 * Streams a remote public URL directly to a local file with redirect SSRF checks
 * and a hard byte cap (avoids buffering large video clips in Node heap).
 */
export async function safeDownloadPublicFile(
  rawUrl: string,
  destPath: string,
  options: {
    maxBytes: number;
    timeoutMs: number;
    headers?: Record<string, string>;
    maxRedirects?: number;
  }
): Promise<{
  bytes: number;
  contentType: string;
  finalUrl: string;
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

    if (!res.body) {
      const arr = new Uint8Array(await res.arrayBuffer());
      if (arr.byteLength === 0) throw new Error('Downloaded file is empty');
      if (arr.byteLength > options.maxBytes) {
        throw new Error(`Remote file exceeds ${(options.maxBytes / (1024 * 1024)).toFixed(0)} MB limit`);
      }
      await fs.writeFile(destPath, arr);
      return {
        bytes: arr.byteLength,
        contentType: res.headers.get('content-type') || 'application/octet-stream',
        finalUrl: safeUrl.toString(),
      };
    }

    let received = 0;
    const reader = res.body.getReader();
    const limitStream = new Readable({
      async read() {
        try {
          const { done, value } = await reader.read();
          if (done) {
            this.push(null);
            return;
          }
          if (value) {
            received += value.byteLength;
            if (received > options.maxBytes) {
              await reader.cancel().catch(() => {});
              this.destroy(
                new Error(`Remote file exceeds ${(options.maxBytes / (1024 * 1024)).toFixed(0)} MB limit`)
              );
              return;
            }
            this.push(value);
          }
        } catch (err) {
          this.destroy(err instanceof Error ? err : new Error('Download stream failed'));
        }
      },
    });

    try {
      await pipeline(limitStream, createWriteStream(destPath));
    } catch (err) {
      await fs.rm(destPath, { force: true }).catch(() => {});
      throw err;
    }

    if (received === 0) {
      await fs.rm(destPath, { force: true }).catch(() => {});
      throw new Error('Downloaded file is empty');
    }

    return {
      bytes: received,
      contentType: res.headers.get('content-type') || 'application/octet-stream',
      finalUrl: safeUrl.toString(),
    };
  }

  throw new Error('Too many redirects');
}
