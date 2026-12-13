import { getPlaybookBySlug } from '@/lib/kb/search';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const item = await getPlaybookBySlug(slug);
  if (!item) return Response.json({ error: 'Playbook not found' }, { status: 404 });
  return Response.json({ playbook: item });
}
