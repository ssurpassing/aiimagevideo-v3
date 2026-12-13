import { getRuntimeConfigs } from '@/lib/db';
import { listModelsByType, type MediaType } from '@/lib/ai/model-catalog';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const typeParam = url.searchParams.get('type');
  const type: MediaType | 'all' =
    typeParam === 'image' || typeParam === 'video' ? typeParam : 'all';

  const cfg = await getRuntimeConfigs();
  const paused = listModelsByType('all').filter(m=>cfg['ops_pause_'+m.id]==='1').map(m=>m.id);
  const promoted = listModelsByType('all').filter(m=>cfg['ops_feature_'+m.id]==='1').map(m=>m.id);
  const models = listModelsByType(type).filter(m=>!paused.includes(m.id));
  if(url.searchParams.has('policy')) return Response.json({paused,promoted});
  return Response.json({
    total: models.length,
    imageCount: listModelsByType('image').filter(m=>!paused.includes(m.id)).length,
    videoCount: listModelsByType('video').filter(m=>!paused.includes(m.id)).length,
    models,
  });
}
