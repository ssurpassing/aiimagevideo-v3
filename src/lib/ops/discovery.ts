// Only canonical, same-origin links from the configured public feeds enter the console.
function link(value: string, origin: string) {
  try {
    const u = new URL(value.trim());
    if (u.origin !== new URL(origin).origin || u.username || u.password || u.search || u.hash || u.href.length > 300) return;
    return u.href;
  } catch { return; }
}

function plain(s: string) {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&').replace(/&#0?39;|&#8217;/g, "'").replace(/&quot;/g, '"').trim();
}

export function readMap(xml: string, origin: string) {
  const pages = new Set<string>();
  for (const match of xml.matchAll(/<loc>\s*([^<]+)<\/loc>/gi)) {
    const address = link(match[1], origin);
    if (!address) continue;
    const path = new URL(address).pathname;
    if (/^\/[a-z]{2}(?:-[a-z]{2})?\/|\.xml$/i.test(path)) continue;
    if (!/amazon|listing|product|shopify|infographic|skin-?care|beauty|jewelry|jewellery|fashion|ghost-mannequin|flat-lay|food|packaging|perfume|banner|video-ad|url-to-video|commercial|poster/i.test(path)) continue;
    pages.add(address);
  }
  return [...pages].sort();
}

export type Inspiration = { title: string; url: string; prompt: string; category: string; asset?: string };

const recipes = [
  [/coffee|tea\b|beverage|drink|bottle|wine/i, 'packaging', 'Wrap [product] in an ivory label. Frame the bottle against smoked glass and light its edges with a narrow window reflection. Preserve the exact wordmark.'],
  [/food|bakery|snack|chocolate|candy|seafood/i, 'product-photo', 'Arrange [product] beside one real ingredient on a warm paper sweep. Shoot from slightly above, with honest portions and the nutrition panel undistorted.'],
  [/beauty|health|skin|cosmetic|perfume/i, 'commercial-ad', 'Keep [product] stationary as a ribbon of soft light crosses its label. Push in slowly, hold on the brand, preserve the cap, glass and liquid level.'],
  [/architect|interior|furniture|texture|landscape/i, 'material-background', 'Place [product] against two planes of contrasting texture. Use shadows to show scale and leave the upper third open for a headline.'],
  [/packag|box|branding|label/i, 'packaging', 'Build a three-quarter view of [product] in a matte sleeve with a die-cut window. Keep the supplied identity intact. Show one open flap and the folded edge.'],
  [/sculpt|ceramic|art\b|photo|design|craft/i, 'product-photo', 'Photograph [product] as a gallery object on a floating plinth. Separate its silhouette with rim light and preserve its surface irregularities.'],
] as const;

// Only locally authored recipes and reviewed CC0 references can become public.
const designRefs = [
  [
    "Ivory label in reflected light",
    "https://polyhaven.com/a/leather_white"
  ],
  [
    "Food packaging on warm paper",
    "https://ambientcg.com/a/Paper005"
  ],
  [
    "Glossy cosmetic reveal",
    "https://ambientcg.com/a/Metal063"
  ],
  [
    "Concrete planes and afternoon shadows",
    "https://polyhaven.com/a/concrete_floor_02"
  ],
  [
    "Matte sleeve with a cutout window",
    "https://polyhaven.com/a/clay_plaster"
  ],
  [
    "Gallery lighting for sculptural products",
    "https://clevelandart.org/art/2022.224"
  ]
] as const;

export function designTemplate(idea: Inspiration) {
  const index = recipes.findIndex(r => r[2] === idea.prompt && r[1] === idea.category);
  if (index < 0 || idea.asset) return;
  const [title, credit] = designRefs[index];
  return { title, credit, preview: '/playbooks/cc0/design-' + index + '.webp' };
}

export function readDesignFeed(xml: string, origin: string) {
  const rows: Inspiration[] = [];
  for (const [block] of xml.matchAll(/<item\b[^>]*>[\s\S]*?<\/item>/gi)) {
    const url = link(plain(block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || ''), origin);
    const title = plain(block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '').slice(0, 140);
    const tags = [...block.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)].map(m => plain(m[1]));
    if (!title || !url || /awards|deadline|register|discount|call for entries/i.test(title)) continue;
    const recipe = recipes.find(([re]) => re.test([title, ...tags].join(' ')));
    if (!recipe || rows.some(r => r.url === url || r.prompt === recipe[2])) continue;
    rows.push({title, url, category: recipe[1], prompt: recipe[2]});
  }
  return rows.slice(0, 4);
}

// One destination per buying task. The wording is ours, never copied from a competitor.
const intents = [
  [/infographic|listing-design/, 'Amazon product infographic generator', '/use-cases/bento-spec-infographics', 'Turn verified dimensions, materials and benefits into an Amazon listing graphic.', 'Start with a plain product shot. Add three verified facts, then compare a dimension overlay with a three-panel benefit layout.', 'Upload a product photo'],
  [/amazon.*video|product-video-for-listings/, 'Amazon product video maker', '/ai-product-video-generator', 'Create a listing video from a single product photo.', 'Show the original pack shot next to a short product reveal. Keep the logo legible, then inspect the final frame for changes to the packaging.', 'Animate a product photo'],
  [/jewel|earring|ring-photo/, 'AI jewelry photography', '/use-cases/jewelry-product-photography', 'Photograph rings and earrings against clean studio backgrounds.', 'Compare the original stone count, metal color and clasp with the render. Demonstrate one macro shot and one neutral catalog view.', 'Try a jewelry photo'],
  [/skincare|skin-care|beauty/, 'Skincare bottle photography', '/use-cases/skincare-product-photography', 'Style a serum bottle without losing the fine print on its label.', 'Use a clear bottle and a frosted bottle. Compare cap geometry and lettering under a softbox and a narrow edge light.', 'Style my bottle'],
  [/shopify.*banner|banner.*shopify/, 'Shopify banner generator', '/use-cases/shopify-product-photography', 'Turn a store photo into a wide campaign hero with space for copy.', 'Show side-by-side wide and mobile crops. Keep the product outside the text area and check the edges before publishing.', 'Draft a store banner'],
  [/ghost-mannequin/, 'Ghost mannequin photography', '/use-cases/ghost-mannequin-photography', 'Test a hollow garment presentation for a clothing listing.', 'Start with front and inside-neck references. Compare the neckline, seams and printed pattern before approving an example.', 'Try a garment photo'],
  [/flat-lay/, 'AI flat lay photography', '/use-cases/flat-lay-photography', 'Arrange a single product and props in a clean overhead composition.', 'Show how a plain item becomes a square listing and a vertical social crop. Leave natural contact shadows and avoid duplicate accessories.', 'Plan a flat lay'],
  [/\/food(?:-|$)|food-photography/, 'AI food photography', '/use-cases/food-product-photography', 'Create a food campaign from a pack shot and an ingredient reference.', 'Compare a simple catalog frame with a styled coffee package. Keep portion size, colors and label copy accurate.', 'Style a food product'],
  [/packaging/, 'AI packaging mockup', '/use-cases/packaging-mockup', 'Preview a carton or sleeve using your own product and artwork.', 'Compare one front panel and a three-quarter fold. Inspect the seam, wordmark and panel order. Use the preview for concept review only.', 'Plan a packaging mockup'],
] as const;

export function draftPages(pages: string[], owned: Set<string>, additions: string[]) {
  const updates = new Set(additions);
  return intents.flatMap(([pattern, keyword, target, intro, example, cta]) => {
    const evidence = pages.filter(u => pattern.test(new URL(u).pathname));
    if (!evidence.length) return [];
    const unique = new Map<string,string>();
    for (const u of evidence.sort((a,b) => Number(updates.has(b))-Number(updates.has(a)) || a.length-b.length)) {
      const host = new URL(u).hostname;
      if (!unique.has(host)) unique.set(host,u);
    }
    const fresh = evidence.filter(u => updates.has(u)).length;
    const title = keyword + ' | AIImageVideo';
    const draft = ['Title: ' + title, 'Meta: ' + intro, '# ' + keyword, intro, '## From input to result', example, 'CTA: ' + cta].join('\n\n');
    return [{ keyword, target, intro, example, cta, existing: owned.has(target), fresh, evidence: [...unique.values()], draft }];
  }).sort((a,b) => b.fresh-a.fresh || b.evidence.length-a.evidence.length);
}

export function comparePages(current: string[], previous?: string[]) {
  const known = new Set(previous || current);
  return current.filter(page => !known.has(page));
}

export function colorTexture(files: Record<string, { '1k'?: { jpg?: { url?: string } } }>) {
  for (const name of ['Diffuse', 'Albedo', 'col_1', 'col_2', 'col_03']) {
    const url = files[name]?.['1k']?.jpg?.url;
    if (url?.startsWith('https://dl.polyhaven.org/file/ph-assets/Textures/')) return url;
  }
}
