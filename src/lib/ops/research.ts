import { reviewResearch } from './review';
import { sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { safeFetchPublicBuffer } from '@/lib/security/ssrf';
import { USE_CASE_CATALOG } from '@/lib/seo/catalog';
import guides from '@/lib/seo/guide-paths.json';
import { persistedDraft } from '@/lib/kb/harvester';
import { control, ensureOps, saveSQL, record } from './events';
import { colorTexture, comparePages, draftPages, readDesignFeed, readMap, type Inspiration } from './discovery';
import { localDay } from './range';

const maps = [
  ...['ai-product-photography','use-cases','industry','tools'].map(k => 'https://www.photoroom.com/sitemap/en/'+k+'.xml'),
  'https://www.pixelcut.ai/sitemaps/index.xml',
  'https://flair.ai/sitemap.xml',
  'https://creatify.ai/sitemap_en.xml',
  'https://www.lovart.ai/sitemap-features.xml',
  'https://www.lovart.ai/sitemap-tools.xml',
];
const feeds = ['https://packagingoftheworld.com/feed','https://thedieline.com/feed/',
  'https://www.designboom.com/feed/', 'https://www.thisiscolossal.com/feed/'];

async function fetchText(url: string) {
  const {buffer} = await safeFetchPublicBuffer(url, {maxBytes: 5_000_000, timeoutMs: 11000, maxRedirects: 2,
    headers: {'User-Agent':'AIImageVideo-Research/1.0 (+https://aiimagevideo.io/contact)'}});
  return buffer.toString('utf8');
}

type Source = { pages: string[]; at: number };
export type Research = {
  at: number; failed: string[]; tracked: number; added: string[]; origins: Record<string,number>;
  drafts: ReturnType<typeof draftPages>; ideas: Inspiration[]; imported: number;
};

async function openAsset(site: string, day: number): Promise<Inspiration> {
  if (site === 'Poly Haven') {
    const options = JSON.parse(await fetchText('https://api.polyhaven.com/assets?t=textures'));
    const names = Object.keys(options).filter(k => /^(marble|plaster|denim|leather|fabric|wood_table|concrete_floor|clay_plaster)[a-z0-9_]*$/.test(k)).sort();
    const key = names[day % names.length];
    if (!key) throw new Error('No textures');
    const file = colorTexture(JSON.parse(await fetchText('https://api.polyhaven.com/files/'+key)));
    if (!file) throw new Error('Texture unavailable');
    return { title: key.replaceAll('_',' '), url:'https://polyhaven.com/a/'+key, asset:file, category:'material-background',
      prompt:'Set [product] on a continuous '+key.replaceAll('_',' ')+' surface. Match the scale of the grain to the object. Use a soft window reflection and preserve its label.' };
  }
  if (site === 'ambientCG') {
    const q = ['marble','fabric','wood','metal','paper'][day%5];
    const list = JSON.parse(await fetchText('https://ambientcg.com/api/v2/full_json?type=Material&limit=20&q='+q)).foundAssets;
    const item = list[Math.floor(day/5)%list.length];
    const asset = item?.previewImage?.['512-PNG'];
    if (!asset?.startsWith('https://acg-media.struffelproductions.com/file/ambientCG-Web/') || !/^[a-z0-9_]+$/i.test(item.assetId)) throw new Error('Material unavailable');
    return {title:item.assetId, url:'https://ambientcg.com/a/'+item.assetId, asset, category:'packaging',
      prompt:'Use the '+q+' finish in the reference for a [product] sleeve. Show the folded edge, leave the central panel clear and exclude the material sphere.'};
  }
  const q = ['brooch','earrings','teapot','vase','perfume'][day%5];
  const items = JSON.parse(await fetchText('https://openaccess-api.clevelandart.org/api/artworks/?cc0=1&has_image=1&limit=30&q='+q)).data
    .filter((x: {share_license_status:string;title:string}) => x.share_license_status==='CC0' && x.title?.toLowerCase().includes(q));
  const item = items[Math.floor(day/5)%items.length];
  const asset = item?.images?.web?.url;
  if (!asset?.startsWith('https://openaccess-cdn.clevelandart.org/') || !/^https:\/\/(www\.)?clevelandart.org\/art\//.test(item.url)) throw new Error('Image unavailable');
  return {title:item.title.slice(0,80), url:item.url, asset, category:'product-photo',
    prompt:'Use the '+q+' reference to study light and scale. Photograph [product] on a neutral museum sweep, preserving its original details and proportions. Avoid extra props.'};
}

export async function refreshResearch() {
  await ensureOps();
  const db = getDb();
  const at = Date.now();
  const day = Date.parse(localDay(at))/86400000;
  const lock = await db.execute(sql`insert into v3_ops_control(key,value) values ('researchLock',to_jsonb(${at}::bigint))
    on conflict(key) do update set changed=now(),value=excluded.value
    where v3_ops_control.changed<now()-interval '5 minutes' returning key`);
  if (!lock.length) return;
  try {
    const previous = await control<Record<string,Source>>('researchMaps',{});
    const last = await control<Research|null>('research',null);
    const snapshot = {...previous};
    const failed: string[] = [];
    const added = new Set(last && localDay(last.at)===localDay(at) ? last.added : []);
    const ideas: Inspiration[] = [];
    let imported = 0;
    async function collect(key:string, fn:()=>Promise<void>) {
      try { await fn(); } catch { failed.push(key); }
    }
    // Serialize each site's requests. One unavailable origin cannot reset its baseline.
    await Promise.all([...new Set(maps.map(x=>new URL(x).host))].map(async host=>{
      for (const url of maps.filter(x=>new URL(x).host===host)) await collect(url,async()=>{
        const pages = readMap(await fetchText(url),url);
        if (!pages.length) throw new Error('Empty map');
        for (const page of comparePages(pages,previous[url]?.pages)) added.add(page);
        snapshot[url]={pages,at};
      });
    }));
    await Promise.all(feeds.map(url=>collect(url,async()=>{
      const xml = await fetchText(url).catch(async err => {
        if (err?.name !== 'TimeoutError' && !/fetch failed|Upstream HTTP 5/.test(err?.message)) throw err;
        return fetchText(url);
      });
      if (!xml.includes('<item')) throw new Error('No items');
      ideas.push(...readDesignFeed(xml,url));
    })));
    await Promise.all(['Poly Haven','ambientCG','Cleveland Museum of Art'].map(site=>collect(site,async()=>{
      const idea=await openAsset(site,day);
      ideas.push(idea);
      if (await persistedDraft(idea,site)) imported++;
    })));
    const templates = new Map(ideas.filter(item=>!item.asset).map(item=>[item.prompt,item]));
    for (const item of templates.values()) {
      await collect(new URL(item.url).hostname, async () => {
        if (await persistedDraft(item, new URL(item.url).hostname)) imported++;
      });
    }
    const pages = [...new Set(Object.values(snapshot).flatMap(s=>s.pages))];
    const origins: Record<string,number> = {};
    for (const page of pages) {
      const host=new URL(page).host;
      origins[host]=(origins[host]||0)+1;
    }
    const owned = new Set([...guides, ...USE_CASE_CATALOG.map(u=>'/use-cases/'+u.slug)]);
    const merged = [...new Map([...(last?.ideas||[]), ...ideas].map(i=>[i.url,i])).values()];
    const result: Research = {at,failed,tracked:pages.length,added:[...added],origins,imported,
      drafts:draftPages(pages,owned,[...added]), ideas:[...ideas,...merged.filter(row=>!ideas.some(i=>i.url===row.url))].slice(0,48)};
    await db.transaction(async tx=>{
      await tx.execute(saveSQL('researchMaps',snapshot));
      await tx.execute(saveSQL('research',result));
    });
    await record('research','discovery',null,{imported,added:result.added,failed,tracked:pages.length});
    const review = await reviewResearch(result);
    return { ...result, review };
  } finally {
    await db.execute(sql`delete from v3_ops_control where key='researchLock' and value=to_jsonb(${at}::bigint)`);
  }
}
