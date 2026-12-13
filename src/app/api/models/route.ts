import { listModelsByType, type MediaType } from '@/lib/ai/model-catalog';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const typeParam = url.searchParams.get('type');
  const type: MediaType | 'all' =
    typeParam === 'image' || typeParam === 'video' ? typeParam : 'all';

  const models = listModelsByType(type);
  return Response.json({
    total: models.length,
    imageCount: listModelsByType('image').length,
    videoCount: listModelsByType('video').length,
    models,
  });
}
