import { listPublishedPlaybooks } from '@/lib/kb/search';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get('q') || '';
  const vertical = url.searchParams.get('vertical') || 'all';
  const limit = Number(url.searchParams.get('limit') || 36);

  const items = await listPublishedPlaybooks({ q, vertical, limit });
  return Response.json({ items, total: items.length });
}
