import { record } from '@/lib/ops/events';
import { getRuntimeConfigs } from '@/lib/db';
import { safeFetchPublicBuffer } from '@/lib/security/ssrf';
import { logSystemEvent } from '@/lib/telemetry';

export type SerperOrganicResult = {
  title: string;
  link: string;
  snippet: string;
  position?: number;
  date?: string;
};

export type SerperImageResult = {
  title: string;
  imageUrl: string;
  thumbnailUrl?: string;
  source?: string;
  link?: string;
  width?: number;
  height?: number;
};

async function getSerperApiKey(): Promise<string> {
  const cfg = await getRuntimeConfigs();
  return (cfg.serper_api_key || process.env.SERPER_API_KEY || '').trim();
}

export async function serperWebSearch(
  query: string,
  opts?: { num?: number; gl?: string; hl?: string; type?: 'search' | 'news' }
): Promise<{
  ok: boolean;
  query: string;
  results: SerperOrganicResult[];
  relatedSearches: string[];
  answerBox?: string;
  error?: string;
}> {
  const apiKey = await getSerperApiKey();
  if (!apiKey) {
    return {
      ok: false,
      query,
      results: [],
      relatedSearches: [],
      error: 'SERPER_API_KEY is not configured in Admin Settings',
    };
  }

  const endpoint =
    opts?.type === 'news'
      ? 'https://google.serper.dev/news'
      : 'https://google.serper.dev/search';
  const startedAt = Date.now();

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        q: query,
        num: Math.min(10, Math.max(1, opts?.num ?? 6)),
        ...(opts?.gl ? { gl: opts.gl } : {}),
        ...(opts?.hl ? { hl: opts.hl } : {}),
      }),
      signal: AbortSignal.timeout(12_000),
    });

    await record('service', 'Serper', null, {ok:res.ok, ms:Date.now()-startedAt});
    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      await logSystemEvent({
        level: 'warn',
        source: 'serper',
        route: endpoint,
        statusCode: res.status,
        latencyMs: Date.now() - startedAt,
        message: `Serper search HTTP ${res.status}: ${errText.slice(0, 200)}`,
        meta: { query },
      });
      return {
        ok: false,
        query,
        results: [],
        relatedSearches: [],
        error: `Serper HTTP ${res.status}`,
      };
    }

    const json = (await res.json()) as {
      organic?: SerperOrganicResult[];
      news?: Array<{ title: string; link: string; snippet: string; date?: string }>;
      relatedSearches?: Array<{ query: string }>;
      answerBox?: { snippet?: string; answer?: string };
    };

    const rawList = opts?.type === 'news' ? json.news || [] : json.organic || [];
    const results: SerperOrganicResult[] = rawList.slice(0, opts?.num ?? 6).map((r, i) => ({
      title: r.title || '',
      link: r.link || '',
      snippet: r.snippet || '',
      date: r.date,
      position: i + 1,
    }));

    return {
      ok: true,
      query,
      results,
      relatedSearches: (json.relatedSearches || [])
        .map((r) => r.query)
        .filter(Boolean)
        .slice(0, 6),
      answerBox: json.answerBox?.answer || json.answerBox?.snippet,
    };
  } catch (err) {
    await record('service', 'Serper', null, {ok:false});
    const message = err instanceof Error ? err.message : 'Serper request failed';
    await logSystemEvent({
      level: 'error',
      source: 'serper',
      route: endpoint,
      latencyMs: Date.now() - startedAt,
      message,
      meta: { query },
    });
    return { ok: false, query, results: [], relatedSearches: [], error: message };
  }
}

export async function serperImageSearch(
  query: string,
  num = 6
): Promise<{
  ok: boolean;
  query: string;
  images: SerperImageResult[];
  error?: string;
}> {
  const apiKey = await getSerperApiKey();
  if (!apiKey) {
    return { ok: false, query, images: [], error: 'SERPER_API_KEY not configured' };
  }

  try {
    const startedAt = Date.now();
    const res = await fetch('https://google.serper.dev/images', {
      method: 'POST',
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        q: query,
        num: Math.min(10, Math.max(1, num)),
      }),
      signal: AbortSignal.timeout(12_000),
    });

    await record('service', 'Serper', null, {ok:res.ok, ms:Date.now()-startedAt});
    if (!res.ok) {
      return { ok: false, query, images: [], error: `Serper Images HTTP ${res.status}` };
    }

    const json = (await res.json()) as {
      images?: Array<{
        title?: string;
        imageUrl?: string;
        thumbnailUrl?: string;
        source?: string;
        link?: string;
        imageWidth?: number;
        imageHeight?: number;
      }>;
    };

    const images: SerperImageResult[] = (json.images || [])
      .filter((img) => img.imageUrl && img.imageUrl.startsWith('http'))
      .slice(0, num)
      .map((img) => ({
        title: img.title || query,
        imageUrl: img.imageUrl!,
        thumbnailUrl: img.thumbnailUrl || img.imageUrl!,
        source: img.source || '',
        link: img.link || '',
        width: img.imageWidth,
        height: img.imageHeight,
      }));

    return { ok: true, query, images };
  } catch (err) {
    await record('service', 'Serper', null, {ok:false});
    return {
      ok: false,
      query,
      images: [],
      error: err instanceof Error ? err.message : 'Serper image search failed',
    };
  }
}

export async function fetchWebpageAnalysis(url: string): Promise<{
  ok: boolean;
  url: string;
  title?: string;
  description?: string;
  excerpt?: string;
  error?: string;
}> {
  try {
    const { buffer, finalUrl } = await safeFetchPublicBuffer(url, {
      maxBytes: 1_500_000,
      timeoutMs: 8_000,
      headers: {
        'User-Agent': 'AIImageVideoCreativeResearchBot/3.0',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    const parsed = new URL(finalUrl);
    const html = buffer.toString('utf8').slice(0, 120_000);
    const titleMatch = html.match(/<title[^>]*>([^<]{1,240})<\/title>/i);
    const descMatch = html.match(
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']{1,400})["']/i
    );
    const cleaned = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 3200);

    return {
      ok: true,
      url: finalUrl,
      title: titleMatch?.[1]?.trim() || parsed.hostname,
      description: descMatch?.[1]?.trim() || '',
      excerpt: cleaned,
    };
  } catch (err) {
    return {
      ok: false,
      url,
      error: err instanceof Error ? err.message : 'Unable to fetch webpage',
    };
  }
}
