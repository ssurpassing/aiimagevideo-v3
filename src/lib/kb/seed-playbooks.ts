import type { PlaybookReport, PlaybookVariable } from '@/lib/db/schema';

export type SeedPlaybook = {
  id: string;
  slug: string;
  contentHash: string;
  title: string;
  titleZh: string;
  summary: string;
  vertical: string;
  mediaType?: 'image' | 'video';
  modelFamily: string;
  difficulty: string;
  qualityScore: number;
  promptTemplate: string;
  variablesJson: PlaybookVariable[];
  reportJson: PlaybookReport;
  techniquesJson: string[];
  previewImageUrl: string;
  sourceRepo: string;
  sourceAuthor: string;
  sourceUrl: string;
  aspectRatio: string;
};

export const FLAGSHIP_PLAYBOOKS: SeedPlaybook[] = [
  {
    id: 'pb-liquid-glass-bento',
    slug: 'apple-liquid-glass-bento-product-infographic',
    contentHash: 'v3-seed-bento-liquid-glass-01',
    title: 'Apple Liquid Glass 8-Module Bento Product Infographic',
    titleZh: 'Apple 液态玻璃 8 模块产品 Bento 信息图策划方案',
    summary:
      'Turn any physical product into a high-converting 16:9 translucent frosted-glass Bento infographic with automatic hero color harmony, crisp metrics, and scannable benefits.',
    vertical: 'ecommerce',
    modelFamily: 'nano-banana-pro',
    difficulty: 'advanced',
    qualityScore: 98,
    aspectRatio: '16:9',
    previewImageUrl: '/playbooks/showcase-bento-matcha.jpg',
    sourceRepo: 'YouMind-OpenLab/awesome-nano-banana-pro-prompts',
    sourceAuthor: 'AIImageVideo Curated KB',
    sourceUrl: 'https://github.com/YouMind-OpenLab/awesome-nano-banana-pro-prompts',
    techniquesJson: [
      'bento-layout-grounding',
      'pixel-perfect-typography',
      'hex-brand-locking',
      'variable-template',
    ],
    variablesJson: [
      { key: 'product_name', label: 'Product Name', example: 'Artisanal Matcha Ceramic Tea Set', required: true },
      { key: 'brand_color', label: 'Hero Brand Color', example: 'Sage Matcha Green & Warm Cream', required: true },
      { key: 'language', label: 'Copy Language', example: 'English', required: false },
    ],
    promptTemplate: `Create an ultra-premium Apple liquid glass Bento grid product infographic (16:9 landscape) for [product_name] in [language].
1) Color System: Derive the entire visual hierarchy from [brand_color] — full saturation for the hero product and focal accents, muted 35% saturation for micro-icons and card borders.
2) Asymmetric Spatial Split:
- Left Hero Card (30% width): Authentic studio photography / 3D ceramic-glass render of [product_name] with clean title label.
- Right 7 Information Modules (70% width): Translucent frosted Apple liquid glass cards (88% opacity) with whisper-thin specular 1px borders and subtle floating drop shadow over a softly blurred light-caustics backdrop.
3) Content Clarity: Crisp Swiss neo-grotesque typography, scannable key benefits, exact numerical specs, and clean botanical/minimal line icons. Zero gibberish copy. Native 2K commercial quality.`,
    reportJson: {
      whyItWorks:
        'Shoppers skim product listings in under 3 seconds. Pairing one tactile studio hero shot (30%) with modular translucent Bento proof cards (70%) delivers both emotional desirability and structured rational proof in a single shareable frame.',
      targetAudience:
        'DTC e-commerce brands, Amazon A+ content teams, Xiaohongshu/Instagram product launch creators, and indie SaaS/hardware founders.',
      requiredInputs: [
        'Product name & 1 clean reference photo (optional for multi-turn consistency)',
        '3–5 real product specs or selling points so text cards stay authentic',
        'Dominant natural/brand color tone',
      ],
      visualFormula: {
        subject: 'Authentic tactile studio product shot anchored on the left Hero tile',
        composition: 'Asymmetric 16:9 Bento grid — 30% Hero showcase + 70% modular info tiles (M2–M8)',
        lighting: 'Soft ethereal light caustics with whisper-thin glass rim highlights',
        palette: 'Single natural hero hue + desaturated 35% icon accents + translucent warm cream glass',
        typography: 'Swiss neo-grotesque headers + bold tabular metric figures, zero cluttered body walls',
      },
      nb3Techniques: [
        'Explicit percentage layout anchoring (30% / 70%) prevents overlapping modules',
        '2K native resolution keeps small icon-metric pairs crisp and legible',
        'Single derived hero palette eliminates rainbow AI clash',
      ],
      pitfalls: [
        'Avoid cramming full paragraphs into cards — limit each tile to 3–6 words or 1 icon + 1 stat',
        'Never generate complex Bento layouts at 1K; text legibility jumps dramatically at 2K',
      ],
      stepByStepGuide: [
        'Define your product name, hero color, and 4 concise proof points in Chatbox',
        'Generate the 16:9 2K master frame using Nano Banana Pro or 2.1',
        'Use a follow-up bounded edit turn if any single metric label needs copy refinement',
      ],
      recommendedAspectRatio: '16:9',
      recommendedResolution: '2K',
    },
  },
  {
    id: 'pb-swiss-hex-poster',
    slug: 'swiss-international-hex-brand-typography-poster',
    contentHash: 'v3-seed-swiss-poster-02',
    title: 'Swiss International Exhibition Poster with Exact HEX Brand Locking',
    titleZh: '瑞士国际主义 HEX 精确锁色字体海报方案',
    summary:
      'Generate agency-grade geometric campaign posters with strict 60-30-10 HEX color locking, razor-sharp display typography, and tactile archival print texture.',
    vertical: 'brand-poster',
    modelFamily: 'nano-banana-2-1',
    difficulty: 'intermediate',
    qualityScore: 97,
    aspectRatio: '3:4',
    previewImageUrl: '/playbooks/showcase-swiss-poster.jpg',
    sourceRepo: 'ZeroLu/awesome-nanobanana-pro',
    sourceAuthor: 'Swiss Grid Lab',
    sourceUrl: 'https://github.com/ZeroLu/awesome-nanobanana-pro',
    techniquesJson: ['hex-brand-locking', 'pixel-perfect-typography', 'structured-four-tier'],
    variablesJson: [
      { key: 'headline', label: 'Main Display Headline', example: 'NANO BANANA 3', required: true },
      { key: 'subhead', label: 'Subhead / Date Line', example: 'VISUAL ARCHITECTURE 2026', required: true },
      { key: 'accent_hex', label: 'Brand Accent HEX', example: '#E8B322', required: true },
    ],
    promptTemplate: `Design a museum-grade Swiss International Style exhibition poster with strict 60-30-10 brand palette locking:
- 60% Background: warm archival uncoated cotton paper (#F7F5EE)
- 30% Primary Ink & Modular Geometry: deep matte carbon black (#141413)
- 10% Brand Accent: bold geometric shapes in exact HEX [accent_hex]
Typography & Exact Copy:
- Top display title strictly reading "[headline]" in ultra-bold Swiss neo-grotesque uppercase, tight tracking, razor-sharp grid alignment.
- Subhead strictly reading "[subhead]" in crisp medium monospace beneath the headline.
- Bauhaus quarter-circle arcs and balanced geometric tension anchor the lower two-thirds.
Finish: Tactile matte offset print ink grain, clean vector-grade edges, zero misspelled letters or extra filler text.`,
    reportJson: {
      whyItWorks:
        '60-30-10 exact HEX ratios combined with generous negative space immediately separate commercial brand design from noisy generic AI art.',
      targetAudience:
        'Brand designers, event organizers, newsletter/podcast creators, and tech startups launching announcements.',
      requiredInputs: [
        'Short 2–4 word display headline',
        '1 concise date/tagline subhead',
        '1 exact 6-digit brand accent HEX code',
      ],
      visualFormula: {
        subject: 'Bold Bauhaus geometric composition anchored on a mathematical grid',
        composition: '3:4 vertical Swiss poster with 60% breathing negative space',
        lighting: 'Flat even museum archival print presentation (no cheesy 3D glows)',
        palette: '60% #F7F5EE warm paper · 30% #141413 carbon ink · 10% custom brand HEX',
        typography: 'Quoted exact uppercase grotesque display title + tracked monospace subhead',
      },
      nb3Techniques: [
        'Wrapping literal copy in double quotes with "strictly reading" eliminates garbled spelling',
        'Direct 6-digit HEX anchoring preserves corporate VI consistency across campaigns',
      ],
      pitfalls: [
        'Avoid more than 2 text blocks on a single poster; longer sentences reduce typography precision',
        'Avoid mixing gradients or neon glows into flat Swiss print aesthetics',
      ],
      stepByStepGuide: [
        'Choose 1 short headline + 1 subhead and pick your exact brand HEX color',
        'Generate at 3:4 / 2K with Nano Banana 2.1',
        'Iterate on alternate campaign dates or languages in follow-up chat turns while keeping the grid locked',
      ],
      recommendedAspectRatio: '3:4',
      recommendedResolution: '2K',
    },
  },
  {
    id: 'pb-obsidian-studio-product',
    slug: 'luxury-obsidian-brass-studio-product-photography',
    contentHash: 'v3-seed-obsidian-speaker-03',
    title: 'Hasselblad Luxury Studio Product Shot on Travertine Plinth',
    titleZh: '哈苏中画幅洞石基座商业静物棚拍方案',
    summary:
      'Replace cheap white-box cutouts with high-margin luxury campaign photography using explicit PBR material contrasts, Roman travertine props, and directional caustics.',
    vertical: '3d-product',
    modelFamily: 'nano-banana-pro',
    difficulty: 'intermediate',
    qualityScore: 96,
    aspectRatio: '3:4',
    previewImageUrl: '/playbooks/showcase-obsidian-speaker.jpg',
    sourceRepo: 'ZeroLu/awesome-nanobanana-pro',
    sourceAuthor: 'Studio Lumiere',
    sourceUrl: 'https://github.com/ZeroLu/awesome-nanobanana-pro',
    techniquesJson: ['pbr-materials-caustics', 'optical-camera-lexicon', 'hex-brand-locking'],
    variablesJson: [
      { key: 'product_description', label: 'Hero Product', example: 'matte obsidian cylindrical wireless speaker', required: true },
      { key: 'metal_accent', label: 'Trim Material & HEX', example: 'brushed brass chamfered ring (#D49B00)', required: false },
    ],
    promptTemplate: `Luxury commercial studio product photograph of a [product_description], featuring micro-chamfered [metal_accent].
Staging: Suspended 15mm above a porous Roman travertine stone plinth against a minimalist warm plaster architectural sweep.
Camera & Optics: Shot on Hasselblad medium format camera with 90mm f/2.8 macro lens, tack-sharp micro-surface realism.
Lighting: Sculpted directional studio key light casting delicate optical caustics across the stone plinth and crisp metallic rim separation along the matte housing. Advertising campaign grade.`,
    reportJson: {
      whyItWorks:
        'Contrasting 3 tactile physical materials (matte anodized surface + micro-chamfered metal + porous stone) signals premium craftsmanship and raises perceived product price instantly.',
      targetAudience:
        'Consumer electronics, skincare/fragrance brands, jewelry, coffee gear, and industrial design teams.',
      requiredInputs: [
        'Product photo (attach in Chatbox to preserve exact shape & logo) OR concise physical description',
        'Desired hero plinth/surface material (travertine, brushed slate, warm oak)',
      ],
      visualFormula: {
        subject: 'Centered industrial hero product with clean silhouette separation',
        composition: '3:4 editorial campaign framing on elevated stone plinth',
        lighting: 'Hard directional key light + subtle rim highlight + grounded caustics',
        palette: 'Warm neutral architectural plaster + obsidian matte + brushed metallic accent',
      },
      nb3Techniques: [
        'Explicit optical lens language (Hasselblad 90mm macro) removes plastic CGI gloss',
        'Uploading a real product photo in Chatbox enables multi-turn scene swaps while keeping geometry intact',
      ],
      pitfalls: [
        'Skip empty buzzwords like "8k masterpiece" — describe surface roughness and micro-bevels instead',
      ],
      stepByStepGuide: [
        'Upload your plain product photo in Chatbox (or describe your product)',
        'Let the advisor lock your geometry and swap the staging to travertine + directional studio light',
        'Generate 2–3 surface variations (stone, oak, water ripple) for A/B ad testing',
      ],
      recommendedAspectRatio: '3:4',
      recommendedResolution: '2K',
    },
  },
  {
    id: 'pb-isometric-json-diorama',
    slug: 'isometric-ceramic-diorama-reusable-json-style',
    contentHash: 'v3-seed-tokyo-diorama-04',
    title: 'Isometric Cutaway Porcelain Diorama (Reusable JSON Style Recipe)',
    titleZh: '等距微缩陶瓷立体盒 · 可批量复用 JSON 视觉系统',
    summary:
      'Lock an entire brand illustration style inside a reusable JSON recipe so you can swap just the subject field to generate 50+ perfectly cohesive website & social visuals.',
    vertical: 'social-media',
    modelFamily: 'nano-banana-2-1',
    difficulty: 'advanced',
    qualityScore: 95,
    aspectRatio: '3:4',
    previewImageUrl: '/playbooks/showcase-tokyo-diorama.jpg',
    sourceRepo: 'VigoZhao/AI-Visual-Prompt-Cookbook',
    sourceAuthor: 'Isometric Forge',
    sourceUrl: 'https://github.com/VigoZhao/AI-Visual-Prompt-Cookbook',
    techniquesJson: ['json-style-recipes', 'pbr-materials-caustics', 'variable-template'],
    variablesJson: [
      { key: 'scene_theme', label: 'Diorama Theme', example: 'sunlit Tokyo architectural design studio', required: true },
      { key: 'key_props', label: 'Signature Mini Props', example: 'oak drafting desk, glowing brass lamp, rolled blueprints, monstera plant', required: false },
    ],
    promptTemplate: `{
  "subject": "Cozy cutaway matte porcelain cube diorama of a [scene_theme]",
  "elements": "[key_props]",
  "camera": "45-degree clean isometric perspective, centered with generous studio margins",
  "lighting": "soft morning global illumination daylight streaming diagonally through tall windows, warm tungsten accent lamp",
  "materials": ["unglazed matte porcelain", "warm natural oak", "tactile clay PBR textures"],
  "backdrop": "clean pale warm sand studio sweep (#EFECE4), soft grounded contact shadow",
  "render_spec": "Octane physical path-traced aesthetic, crisp 2K detail"
}`,
    reportJson: {
      whyItWorks:
        'Brands struggle most with visual inconsistency across posts. Encoding materials, lighting, and backdrop in a strict JSON style recipe guarantees every new topic looks drawn by the same art director.',
      targetAudience:
        'SaaS marketing teams, content creators building themed series, blog cover systems, and mobile apps.',
      requiredInputs: [
        '1 new scene/topic per post (e.g., Tokyo architect studio, Parisian bakery, indie dev desk)',
        '3–5 miniature storytelling props unique to that topic',
      ],
      visualFormula: {
        subject: 'Miniature cutaway architectural cube filled with storytelling props',
        composition: 'Strict 45° isometric centered framing with generous margins',
        lighting: 'Diagonal sunlit window shafts + warm practical lamp accent',
        palette: 'Warm porcelain, oak wood, sage botanical accents over #EFECE4 sand backdrop',
      },
      nb3Techniques: [
        'Structured JSON key-value prompts prevent style drift across multi-day campaigns',
        'Consistent #EFECE4 backdrop makes grids and carousels look cohesive out of the box',
      ],
      pitfalls: [
        'Keep props between 4 and 6 items — overstuffing breaks miniature scale readability',
      ],
      stepByStepGuide: [
        'Keep the JSON style keys untouched and only swap subject + elements in Chatbox',
        'Generate an entire 5-card carousel series in matching porcelain-isometric style',
      ],
      recommendedAspectRatio: '3:4',
      recommendedResolution: '2K',
    },
  },
  {
    id: 'pb-portra-golden-portrait',
    slug: 'kodak-portra-400-golden-hour-identity-portrait',
    contentHash: 'v3-seed-kyoto-portrait-05',
    title: 'Kodak Portra 400 Golden Hour Editorial Portrait (Identity Lock)',
    titleZh: 'Kodak Portra 400 黄金时刻锁脸纪实人像方案',
    summary:
      'Eliminate airbrushed AI skin forever with authentic 85mm f/1.4 film optics and identity-preservation anchors for personal branding, founder headshots, and lifestyle lookbooks.',
    vertical: 'portrait-photo',
    modelFamily: 'nano-banana-2-1',
    difficulty: 'beginner',
    qualityScore: 96,
    aspectRatio: '3:4',
    previewImageUrl: '/playbooks/showcase-kyoto-portrait.jpg',
    sourceRepo: 'ZeroLu/awesome-nanobanana-pro',
    sourceAuthor: 'Portra Analog Lab',
    sourceUrl: 'https://github.com/ZeroLu/awesome-nanobanana-pro',
    techniquesJson: ['optical-camera-lexicon', 'multi-turn-consistency', 'structured-four-tier'],
    variablesJson: [
      { key: 'subject_persona', label: 'Subject / Persona', example: 'young East Asian architect holding a linen notebook', required: true },
      { key: 'setting', label: 'Location & Atmosphere', example: 'sunlit wooden-framed Kyoto cafe window at Golden Hour', required: true },
    ],
    promptTemplate: `Keep the exact facial structure, identity, and proportions of the person consistent (or portray a [subject_persona]).
Setting: Standing beside a [setting], candid unposed editorial moment.
Photography & Optics: Shot on Kodak Portra 400 analog film with an 85mm f/1.4 prime lens, authentic shallow depth of field and creamy bokeh background lights.
Lighting: Warm golden-hour amber rim light grazing the cheekbone, natural eye catchlights.
Realism Mandate: Natural human skin texture with visible pores (zero plastic airbrushing), authentic fabric weave, subtle organic analog film grain.`,
    reportJson: {
      whyItWorks:
        'Audiences immediately distrust overly smooth, glassy AI portraits. Explicit analog film science + explicit "visible pores, zero plastic airbrushing" instructions restore authentic human warmth.',
      targetAudience:
        'Personal brand founders, LinkedIn/X profile makeovers, fashion lookbooks, and editorial storytelling.',
      requiredInputs: [
        '1 clear front-facing selfie/photo (upload in Chatbox for identity locking)',
        'Desired location, wardrobe, and mood',
      ],
      visualFormula: {
        subject: 'Candid chest-up portrait preserving exact facial geometry',
        composition: '85mm portrait compression with shallow background falloff',
        lighting: 'Warm directional Golden Hour side/rim light with crisp eye catchlights',
        palette: 'Warm nostalgic Kodak Portra 400 amber highlights & soft shadow roll-off',
      },
      nb3Techniques: [
        'Identity-anchor opening clause keeps facial proportions steady across new locations',
        'Specific film stock + focal length beats generic "photorealistic" tags',
      ],
      pitfalls: [
        'Avoid combining multiple contradictory lighting cues ("neon cyberpunk + golden hour sunlight")',
      ],
      stepByStepGuide: [
        'Upload your reference portrait photo via the Chatbox paperclip button',
        'Tell the advisor the target scene (Kyoto cafe, Silicon Valley studio, gallery opening)',
        'Generate and iterate wardrobe or backdrop while keeping the same face locked',
      ],
      recommendedAspectRatio: '3:4',
      recommendedResolution: '2K',
    },
  },
  {
    id: 'pb-exploded-alpha-cutout',
    slug: 'exploded-layered-industrial-alpha-cutout-asset',
    contentHash: 'v3-seed-lens-layers-06',
    title: 'Dieter Rams Exploded Layered Cutout Asset (Compositing Ready)',
    titleZh: '极简工业三层拆解悬浮切图 · 设计合成素材方案',
    summary:
      'Produce razor-sharp, cleanly separated floating product components designed for direct Figma, After Effects, and landing-page hero compositing without tedious masking.',
    vertical: 'transparent-asset',
    modelFamily: 'nano-banana-pro',
    difficulty: 'advanced',
    qualityScore: 97,
    aspectRatio: '1:1',
    previewImageUrl: '/playbooks/showcase-lens-layers.jpg',
    sourceRepo: 'flaqai/awesome-nano-banana-prompts',
    sourceAuthor: 'Alpha Layer Studio',
    sourceUrl: 'https://github.com/flaqai/awesome-nano-banana-prompts',
    techniquesJson: ['layer-alpha-cutout', 'pbr-materials-caustics', 'bounded-regional-editing'],
    variablesJson: [
      { key: 'object_name', label: 'Hardware / Object', example: 'precision industrial camera lens', required: true },
      { key: 'core_accent_hex', label: 'Core Accent HEX', example: '#D49B00', required: false },
    ],
    promptTemplate: `Clean layered-design studio cutout composition of a [object_name] disassembled into three floating concentric optical/mechanical layers vertically aligned with generous negative spacing:
- Top layer: translucent frosted optical glass shell with crisp refraction
- Middle layer: knurled anodized silver aluminum mechanical ring with fine machined markings
- Bottom layer: warm amber-gold precision core element ([core_accent_hex])
Compositing Spec: Isolated over a pure minimalist off-white backdrop engineered for clean alpha cutout extraction, razor-sharp silhouette edge separation, balanced shadowless technical studio lighting. Dieter Rams inspired precision.`,
    reportJson: {
      whyItWorks:
        'Exploded hardware views communicate engineering depth at a glance — ideal for hero banners, pricing feature cards, and motion-graphic animations.',
      targetAudience:
        'Hardware startups, UI/UX web designers, Figma/Framer builders, and motion designers.',
      requiredInputs: [
        'Object/device name to decompose into 3 clear functional layers',
        '1 signature accent color for the core component',
      ],
      visualFormula: {
        subject: '3 vertically stacked floating precision components with negative spacing',
        composition: '1:1 balanced centered technical elevation',
        lighting: 'Shadowless technical studio wrap lighting with crisp edge speculars',
        palette: 'Frosted glass + anodized silver + single precision accent HEX',
      },
      nb3Techniques: [
        'Generous inter-layer negative spacing enables instant layer slicing or clean alpha cutouts',
        'Shadowless technical lighting avoids dirty gray backdrop halos during compositing',
      ],
      pitfalls: [
        'Limit exploded views to 3–4 hero layers; 10+ tiny screws clutter mobile viewports',
      ],
      stepByStepGuide: [
        'Specify your hardware/product and its 3 storytelling layers in Chatbox',
        'Generate at 1:1 2K resolution for crystal-clear machined edges',
        'Drop directly into your landing page hero or Figma design system',
      ],
      recommendedAspectRatio: '1:1',
      recommendedResolution: '2K',
    },
  },
  // ============================================================================
  // Flagship Multi-Model Video Playbooks (Veo 3.1, Kling 4.0, Seedance 2.5, Wan 3.0, Sora 2, Runway)
  // ============================================================================
  {
    id: 'pb-video-veo31-commercial-hero',
    slug: 'veo-3-1-4k-commercial-product-reveal-with-native-audio',
    contentHash: 'v3-seed-video-veo31-01',
    title: 'Veo 3.1 4K Commercial Product Reveal & Sound Design',
    titleZh: 'Veo 3.1 4K 商业产品揭幕短片与原生声效导演方案',
    summary:
      '8-second ultra-crisp 4K TVC commercial reveal engineered for Veo 3.1 with timed camera dolly choreography, condensation macro physics, and synchronized foley audio cues.',
    vertical: 'ecommerce',
    mediaType: 'video',
    modelFamily: 'veo_3_1-fast-4K',
    difficulty: 'intermediate',
    qualityScore: 97,
    aspectRatio: '16:9',
    previewImageUrl: '/playbooks/showcase-obsidian-speaker.jpg',
    sourceRepo: 'serper://veo3-commercial-prompts',
    sourceAuthor: 'AIImageVideo Video Director KB',
    sourceUrl: 'https://aiimagevideo.io/playbooks',
    techniquesJson: ['veo3-native-audio', 'dolly-in-choreography', '4k-tvc-lighting'],
    variablesJson: [
      { key: 'product_name', label: 'Product Name', example: 'Matte Obsidian Wireless Speaker', required: true },
      { key: 'surface_material', label: 'Stage Surface', example: 'wet black slate with subtle mist', required: true },
    ],
    promptTemplate:
      '[0-3s] Ultra-slow motorized macro dolly-in across [surface_material], catching crisp golden rim reflections on [product_name]. [3-6s] Camera glides upward at 30 degrees into an architectural 3/4 hero reveal as warm volumetric key light sweeps across the brushed metal dial. [6-8s] Lock steady hero frame with shallow depth of field (85mm anamorphic). Audio: deep resonant bass hum transitioning into a crisp tactile metallic click and soft ambient room air. No text overlays, zero morphing.',
    reportJson: {
      whyItWorks:
        'Segmenting an 8-second Veo 3.1 prompt into timed beat brackets ([0-3s], [3-6s], [6-8s]) prevents erratic mid-clip camera drift and synchronizes Veo native foley sound to the exact visual reveal.',
      targetAudience: 'DTC hardware brands, Amazon A+ video sellers, and Kickstarter launch teams',
      requiredInputs: [
        'Optional: 1 clean 2K hero product still for Veo 3.1 Frame-to-Video identity lock',
        'Desired stage surface texture and sound mood',
      ],
      visualFormula: {
        subject: 'Centered luxury hardware product anchored on tactile mineral surface',
        composition: '16:9 anamorphic dolly-in arc resolving into a centered commercial lock-off',
        lighting: 'Sweeping warm key light + cool rim separation against deep studio falloff',
        palette: 'Obsidian darks + champagne brass highlights + neutral slate',
      },
      nb3Techniques: [
        'Use explicit timecode beats ([0-3s], [3-6s], [6-8s]) for smooth Veo 3.1 pacing',
        'Include an explicit "Audio:" cue so Veo generates studio foley instead of noisy music',
      ],
      pitfalls: [
        'Never stack 4 different camera moves (pan + zoom + orbit + tilt) inside one 8s clip',
        'Specify "No text overlays" to prevent garbled floating logos in motion',
      ],
      stepByStepGuide: [
        'Generate your hero product still with Nano Banana Pro or upload a real photo',
        'Switch Studio card model to veo_3_1-fast-4K or veo3-fast-frames',
        'Customize the stage surface and render your 8-second commercial cut',
      ],
      recommendedAspectRatio: '16:9',
      recommendedResolution: '4k',
    },
  },
  {
    id: 'pb-video-kling4-liquid-orbit',
    slug: 'kling-4-0-high-speed-liquid-splash-product-orbit',
    contentHash: 'v3-seed-video-kling4-02',
    title: 'Kling 4.0 High-Speed Liquid Splash & 180° Product Orbit',
    titleZh: 'Kling 4.0 高速流体飞溅与 180° 环绕广告大片',
    summary:
      'High-conversion beverage, skincare, and fragrance hero reel using Kling 4.0 / 3.0 Pro physics simulation for crystal-clear slow-motion water/tea ribbons around a locked bottle.',
    vertical: '3d-product',
    mediaType: 'video',
    modelFamily: 'kling-3.0/video-pro',
    difficulty: 'advanced',
    qualityScore: 96,
    aspectRatio: '9:16',
    previewImageUrl: '/playbooks/showcase-bento-matcha.jpg',
    sourceRepo: 'serper://kling-seedance-video-prompts',
    sourceAuthor: 'AIImageVideo Video Director KB',
    sourceUrl: 'https://aiimagevideo.io/playbooks',
    techniquesJson: ['kling-fluid-physics', 'slow-motion-120fps', '9x16-social-reel'],
    variablesJson: [
      { key: 'bottle_product', label: 'Bottle / Beverage', example: 'frosted celadon green cold-brew oolong tea can', required: true },
      { key: 'liquid_element', label: 'Liquid / Botanical', example: 'crystal amber tea splash and dewy tea leaves', required: true },
    ],
    promptTemplate:
      'Commercial high-speed phantom camera shot at 120fps slow motion. [bottle_product] stands rock-steady center frame covered in fine cold condensation droplets. Dynamic ribbons of [liquid_element] erupt cleanly from behind the base in a graceful spiral arc, backlit by crisp sunlight caustics. Smooth 120-degree orbital camera sweep from low angle to eye level. Razor-sharp glass refraction, clean alabaster studio backdrop, consistent label geometry throughout.',
    reportJson: {
      whyItWorks:
        '120fps slow-motion splash arcs stop vertical scroll within 0.8 seconds on TikTok, Reels, and Xiaohongshu while keeping product packaging centered and legible.',
      targetAudience: 'Beverage, cosmetics, skincare, and perfume brands running paid social ads',
      requiredInputs: [
        '1 clean front-facing product photo to anchor label consistency via image-to-video',
        'Liquid color & botanical accent elements',
      ],
      visualFormula: {
        subject: 'Stationary condensation-beaded product surrounded by backlit liquid ribbons',
        composition: '9:16 vertical center anchor with 120-degree smooth orbital motion',
        lighting: 'Strong translucent backlight to make fluid edges glow like crystal',
        palette: 'Clean studio alabaster + vibrant translucent liquid accent',
      },
      nb3Techniques: [
        'Anchor the product as "rock-steady center frame" so Kling animates the fluid rather than warping the label',
        'Pair with Nano Banana 2.1 start frame for 100% faithful packaging reproduction',
      ],
      pitfalls: [
        'Avoid chaotic multi-direction splashes that obscure the front logo',
      ],
      stepByStepGuide: [
        'Upload your product bottle or render Frame 1 in Visual Studio',
        'Select kling-3.0/video-pro or kling-4.0/keyframe-to-video (5s, 1080p)',
        'Render vertical 9:16 cut ready for Reels/TikTok ads',
      ],
      recommendedAspectRatio: '9:16',
      recommendedResolution: '1080p',
    },
  },
  {
    id: 'pb-video-seedance25-editorial-fashion',
    slug: 'seedance-2-5-cinematic-fashion-lookbook-motion',
    contentHash: 'v3-seed-video-seedance25-03',
    title: 'Seedance 1.0 Pro Fast Editorial Fashion & Founder Lookbook Film',
    titleZh: 'Seedance 1.0 时尚画报与创始人质感动态短片',
    summary:
      'Natural micro-expression, fabric wind physics, and handheld Kodak 35mm cadence tailored for Seedance 1.0 Pro Fast — completely eliminating stiff robotic AI movement at ultra-low credit cost.',
    vertical: 'portrait-photo',
    mediaType: 'video',
    modelFamily: 'bytedance/seedance-v1-pro-fast',
    difficulty: 'intermediate',
    qualityScore: 95,
    aspectRatio: '9:16',
    previewImageUrl: '/playbooks/showcase-kyoto-portrait.jpg',
    sourceRepo: 'serper://kling-seedance-video-prompts',
    sourceAuthor: 'AIImageVideo Video Director KB',
    sourceUrl: 'https://aiimagevideo.io/playbooks',
    techniquesJson: ['seedance-natural-motion', '35mm-handheld', 'golden-hour-fabric'],
    variablesJson: [
      { key: 'subject_desc', label: 'Subject & Outfit', example: 'architect in tailored oatmeal linen coat', required: true },
      { key: 'location', label: 'Setting', example: 'sunlit Kyoto cedar gallery corridor', required: true },
    ],
    promptTemplate:
      'Handheld 35mm cinema film lookbook clip of [subject_desc] walking unhurriedly through [location] during late afternoon golden hour. Gentle breeze catches the linen coat hem and loose hair strands. Subject pauses, turns gently toward the 50mm lens with a calm understated glance, natural breathing and subtle eye blink. Warm backlit dust motes, authentic Kodak film grain, soft organic camera sway, natural skin texture.',
    reportJson: {
      whyItWorks:
        'Small, physically grounded actions (unhurried step, fabric breeze, natural eye blink) play to Seedance 1.0 Pro Fast motion realism and avoid uncanny facial distortion.',
      targetAudience: 'Apparel labels, personal IP founders, luxury hospitality, and lifestyle brands',
      requiredInputs: [
        '1 editorial portrait start frame (e.g., generated via Kodak Portra playbook)',
        'Wardrobe material and setting mood',
      ],
      visualFormula: {
        subject: 'Editorial human subject performing one calm natural gesture',
        composition: '9:16 medium shot with gentle handheld tracking sway',
        lighting: 'Warm directional golden-hour window light + soft shadow contrast',
        palette: 'Warm sandstone, oatmeal linen, cedar wood, natural skin tones',
      },
      nb3Techniques: [
        'Describe fabric physics ("gentle breeze catches linen hem") to sell live-action realism',
        'Keep facial motion subtle ("calm glance, natural blink") instead of wide theatrical grins',
      ],
      pitfalls: [
        'Fast running or complex hand-to-face gestures increase finger artifacts',
      ],
      stepByStepGuide: [
        'Lock your portrait look using Nano Banana 3 or Seedream 5.5 first',
        'Send the start frame to bytedance/seedance-v1-pro-fast',
        'Render a 5–10s 720p/1080p hero loop for website backgrounds or social reels',
      ],
      recommendedAspectRatio: '9:16',
      recommendedResolution: '1080p',
    },
  },
  {
    id: 'pb-video-wan3-ecommerce-ugc',
    slug: 'wan-3-0-ecommerce-unboxing-lifestyle-hook-reel',
    contentHash: 'v3-seed-video-wan3-04',
    title: 'Wan 3.0 High-CTR E-Commerce Lifestyle & Product Demo Reel',
    titleZh: 'Wan 3.0 电商种草与真实场景体验高点击短视频',
    summary:
      'Cost-efficient 1080p commercial lifestyle demo built for Wan 3.0 & Wan 2.7 — ideal for A/B testing dozens of TikTok Shop, Shopify, and Xiaohongshu ad hooks at low credit cost.',
    vertical: 'social-media',
    mediaType: 'video',
    modelFamily: 'wan/3-0-video',
    difficulty: 'beginner',
    qualityScore: 93,
    aspectRatio: '9:16',
    previewImageUrl: '/playbooks/showcase-tokyo-diorama.jpg',
    sourceRepo: 'serper://sora2-wan3-director-guides',
    sourceAuthor: 'AIImageVideo Video Director KB',
    sourceUrl: 'https://aiimagevideo.io/playbooks',
    techniquesJson: ['wan3-fast-iteration', 'ugc-hand-demo', 'hook-first-3s'],
    variablesJson: [
      { key: 'product_item', label: 'Product', example: 'minimalist brass espresso tamper and ceramic cup', required: true },
      { key: 'ambient_scene', label: 'Lifestyle Desk / Room', example: 'warm morning sunlit oak kitchen counter', required: true },
    ],
    promptTemplate:
      'Crisp natural daylight lifestyle commercial shot on [ambient_scene]. Camera smoothly pushes in over [product_item] as gentle steam rises through angled morning sunbeams. Clean natural human hand enters softly from right frame to lift the cup, revealing tactile matte finish and warm reflections. Authentic shallow depth of field, cozy editorial color grading, steady gimbal glide, ultra-clean commercial detail.',
    reportJson: {
      whyItWorks:
        'Authentic daylight lifestyle cues feel native in social feeds rather than overly polished ads, driving 2–3x higher thumb-stop rate while keeping per-test credit cost low.',
      targetAudience: 'Performance marketers, TikTok Shop / Shopify merchants, and UGC agencies',
      requiredInputs: [
        'Product category + target usage environment',
        'Optional product photo for image-to-video lock',
      ],
      visualFormula: {
        subject: 'Everyday hero product placed in aspirational sunlit domestic scene',
        composition: '9:16 smooth push-in gimbal move with clean headroom for native app captions',
        lighting: 'Natural window morning sunbeams with soft ambient bounce',
        palette: 'Warm oak, sunlit cream, natural product hero accents',
      },
      nb3Techniques: [
        'Use Wan 3.0 / Wan 2.7 for rapid hook variations before scaling winners to Veo 3.1 4K',
        'Leave top 18% clean negative space for TikTok/Reels hook titles',
      ],
      pitfalls: [
        'Keep hand interaction simple (one lift or pour) to avoid multi-hand physics glitches',
      ],
      stepByStepGuide: [
        'Brief your product + 3 hooks in Visual Studio',
        'Render 3 parallel variations using wan/3-0-video or wan/2-7',
        'Export MP4 directly for paid social A/B testing',
      ],
      recommendedAspectRatio: '9:16',
      recommendedResolution: '1080p',
    },
  },
  {
    id: 'pb-video-sora2-brand-storyboard',
    slug: 'sora-2-multi-shot-brand-film-storyboard',
    contentHash: 'v3-seed-video-sora2-05',
    title: 'Gemini Omni 1.2 & Veo 3.1 Multi-Shot Brand Launch Film Storyboard',
    titleZh: 'Gemini Omni 1.2 多镜头品牌发布短片与丝滑转场脚本',
    summary:
      'Cohesive 3-shot narrative mini-commercial crafted for Gemini Omni 1.2 Flash & Veo 3.1 Lite — linking architectural wide establishing shot, tactile close-up, and brand hero payoff in one fluid cut.',
    vertical: 'brand-poster',
    mediaType: 'video',
    modelFamily: 'google/gemini-omni-flash-1-2',
    difficulty: 'advanced',
    qualityScore: 94,
    aspectRatio: '16:9',
    previewImageUrl: '/playbooks/showcase-swiss-poster.jpg',
    sourceRepo: 'serper://sora2-wan3-director-guides',
    sourceAuthor: 'AIImageVideo Video Director KB',
    sourceUrl: 'https://aiimagevideo.io/playbooks',
    techniquesJson: ['sora2-multi-shot', 'match-cut-transition', 'cinematic-brand-film'],
    variablesJson: [
      { key: 'brand_theme', label: 'Brand / Launch Theme', example: 'minimalist architectural audio studio', required: true },
      { key: 'hero_color', label: 'Signature Color', example: 'saffron gold #E8B322', required: true },
    ],
    promptTemplate:
      'Shot 1 (Wide): Architectural brutalist gallery bathed in dramatic shafts of morning light, subtle accent of [hero_color] guiding the eye toward [brand_theme]. Smooth match-cut into Shot 2 (Macro): Extreme close-up gliding across precision brushed metal and warm stone textures with crisp specular sheen. Shot 3 (Hero Reveal): Slow symmetrical pull-back unveiling the complete hero composition with calm monumental poise. Shot on ARRI Alexa 65, 40mm prime, rich filmic contrast, coherent palette across all cuts.',
    reportJson: {
      whyItWorks:
        'Linking Wide → Macro → Hero Reveal through a single signature color motif maintains visual coherence across cuts, producing agency-caliber keynote openers.',
      targetAudience: 'Brand directors, SaaS/hardware keynote teams, and creative studios',
      requiredInputs: [
        'Core launch theme & 1 signature brand accent color',
        'Desired camera pace (contemplative vs kinetic)',
      ],
      visualFormula: {
        subject: '3-beat visual narrative anchored by consistent material & color motif',
        composition: '16:9 widescreen ARRI cinema framing',
        lighting: 'Architectural chiaroscuro shafts + controlled studio speculars',
        palette: 'Warm stone + obsidian + single signature brand accent',
      },
      nb3Techniques: [
        'Explicitly repeat the signature color & lens ("ARRI Alexa 65") to lock grading across cuts',
        'Great for Gemini Omni 1.2 Flash, Veo 3.1 Lite, and Kling 4.0 multi-shot sequences',
      ],
      pitfalls: [
        'Cap at 2–3 distinct beats per generation so each shot has room to breathe',
      ],
      stepByStepGuide: [
        'Ask the Studio Agent to adapt the 3-shot script to your brand narrative',
        'Choose google/gemini-omni-flash-1-2 or veo-3-1 directly on the concept card',
        'Render 16:9 brand opener for hero banner or launch keynote',
      ],
      recommendedAspectRatio: '16:9',
      recommendedResolution: '1080p',
    },
  },
  {
    id: 'pb-video-minimax-h3-exploded-3d',
    slug: 'minimax-h3-industrial-exploded-assembly-animation',
    contentHash: 'v3-seed-video-minimax-h3-06',
    title: 'MiniMax H3 / Hailuo 3D Exploded Hardware Assembly Motion',
    titleZh: 'MiniMax H3 / Hailuo 硬件工业 3D 爆炸组装动画',
    summary:
      'Apple-keynote style precision 3D exploded hardware reveal where optical lenses, anodized aluminum rings, and sensors glide smoothly into magnetic lock.',
    vertical: '3d-product',
    mediaType: 'video',
    modelFamily: 'minimax-h3/text-to-video',
    difficulty: 'advanced',
    qualityScore: 95,
    aspectRatio: '16:9',
    previewImageUrl: '/playbooks/showcase-lens-layers.jpg',
    sourceRepo: 'serper://kling-seedance-video-prompts',
    sourceAuthor: 'AIImageVideo Video Director KB',
    sourceUrl: 'https://aiimagevideo.io/playbooks',
    techniquesJson: ['exploded-assembly', 'apple-keynote-3d', 'pbr-machined-metal'],
    variablesJson: [
      { key: 'hardware_device', label: 'Hardware Device', example: 'precision telephoto camera lens with glass optics and copper coils', required: true },
    ],
    promptTemplate:
      'Apple keynote 3D product film on clean soft off-white studio cyclorama. Disassembled precision components of [hardware_device] float gracefully in crisp axial alignment—multi-coated optical glass, anodized silver aluminum barrel, machined brass rings. With buttery mechanical easing, the floating layers glide smoothly together and snap seamlessly into a unified solid device as soft studio specular highlights roll across the chamfered edges. Octane render realism, 60fps smooth motion.',
    reportJson: {
      whyItWorks:
        'Exploded-to-assembled motion instantly proves engineering craftsmanship for technical hardware, consumer electronics, and crowdfunding landing pages.',
      targetAudience: 'Hardware startups, industrial design studios, and tech product marketers',
      requiredInputs: [
        'Hardware device name and 3 key internal layers to highlight',
        'Optional exploded start frame from Nano Banana / Flux 3',
      ],
      visualFormula: {
        subject: 'Axially aligned floating engineering layers converging into assembled product',
        composition: '16:9 crisp orthographic-leaning hero 3/4 view',
        lighting: 'Shadowless technical softbox wrap + sliding anodized edge highlights',
        palette: 'Clean studio alabaster + machined silver + precision brass/cobalt accents',
      },
      nb3Techniques: [
        'Use "axial alignment" and "buttery mechanical easing" for smooth non-warping assembly',
        'Pairs seamlessly with minimax-h3/image-to-video or hailuo/2-3-image-to-video-pro',
      ],
      pitfalls: [
        'Keep visible floating parts to 3–5 hero assemblies rather than dozens of tiny screws',
      ],
      stepByStepGuide: [
        'Generate the exploded frame first or run direct text-to-video on minimax-h3/text-to-video',
        'Render at 16:9 for hero autoplay website backgrounds',
      ],
      recommendedAspectRatio: '16:9',
      recommendedResolution: '1080p',
    },
  },
];
