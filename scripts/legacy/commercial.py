"""Preserve guide URLs and add task-specific Studio entry points during export."""
import re
from html import escape

# Static editorial copy follows each guide's original language.
GUIDES = {
    "grok-ai-generator": (
        "Grok Image to Video Generator", "obsidian-speaker", "Speaker on a studio plinth",
        "Upload one photo for Grok Video 1.5. Try a slow push toward the speaker grille while a highlight crosses the rim. Keep the logo still and check the first and last frames before exporting.",
        "Edit my camera move", "/product-image-to-video", "Animate a product photo"),
    "es/grok-ai-generator": (
        "Grok AI de imagen a vídeo", "obsidian-speaker", "Altavoz de estudio",
        "Sube una foto para Grok Video 1.5. Acerca la cámara a la rejilla del altavoz mientras un reflejo recorre el borde. Comprueba el logotipo al principio y al final.",
        "Editar movimiento", "/es/image-to-video", "Explorar imagen a vídeo"),
    "generated/gpt-image-2-poster-generator": (
        "GPT Poster Maker for Product Launches and Events", "swiss-poster", "Graphic poster with bold geometric forms",
        "Start with your product photo, an exact headline and two brand colors. Reserve space for the offer and proofread every date and price. The Studio draft uses GPT Image 2.6 Economy.",
        "Plan my poster", "/use-cases/brand-posters-typography", "Explore brand typography"),
    "ai-product-video-generator": (
        "AI Product Video Generator for Ecommerce", "lens-layers", "Exploded lens composition",
        "For a product reveal, start on a single detail and pull back to show the complete item. For a campaign, plan separate shots for the opening, demonstration and closing frame.",
        "Plan a product reveal", "/use-cases/ai-commercial-video-ads", "Plan a multi-shot video ad"),
    "ai-product-image-generator": (
        "AI Product Image Generator for Online Stores", "bento-matcha", "Ceramic tea set and product details",
        "Upload a clear photo of the actual item. Keep one clean catalog image, then use a second composition to explain a verified feature. Check labels and scale against your original.",
        "Plan my product photos", "/use-cases/amazon-listing-image-generator", "Create Amazon listing images"),
    "product-image-to-video": (
        "Product Image to Video AI", "obsidian-speaker", "Product photo with a textured speaker grille",
        "Use a single photo as the first frame. Choose a slow push-in for surface detail or a short arc for depth. For the speaker, keep the grille fixed and move the camera only slightly to the right.",
        "Animate my product photo", "/use-cases/ai-commercial-video-ads", "Build a full ad from multiple shots"),
}


def enhance(path, html):
    key = path.strip("/")
    if key not in GUIDES:
        return html
    title, photo, alt, intro, action, link, label = GUIDES[key]
    target = "/studio?brief=" + key
    if key.endswith("grok-ai-generator"):
        html = html.replace('class="start" href="/studio?mode=image"', 'class="start" href="' + target + '"')
        html = html.replace('href="/studio?mode=image"', 'href="/studio?model=grok-imagine-image-2-0"')
        html = html.replace('href="/studio?mode=video"', 'href="' + target + '"')
        html = html.replace('href="' + target + '"><h3>Text to Video', 'href="/studio?mode=video"><h3>Text to Video')
        html = html.replace('href="' + target + '"><h3>Texto a Video', 'href="/studio?mode=video"><h3>Texto a Video')
    else:
        html = re.sub('href="/studio[?]mode=(?:video|image)"', 'href="' + target + '"', html)
    more = (' · <a href="/use-cases/shopify-product-photography">Style a Shopify collection</a>'
            if key == "ai-product-image-generator" else "")
    block = f"""<div class="hero commercial">
<img src="/playbooks/showcase-{photo}.jpg" alt="{escape(alt)}" fetchpriority="high">
<h1>{title}</h1><p>{intro}</p>
<a class="start" href="{target}">{action} →</a>
<p><a href="{link}">{label}</a>{more}</p></div>"""
    html = re.sub(r'<div class="hero">.*?</div>', block, html, count=1, flags=re.S)
    html = re.sub(r'<title>.*?</title>', '<title>' + title + ' | AIImageVideo</title>', html)
    if key.endswith("grok-ai-generator"):
        spanish = key.startswith("es/")
        note = ("Grok Video 1.5 necesita una imagen. Para generar vídeo solo con texto, elige Veo 3.1 Lite en Studio. Para crear una imagen, usa Grok Image 2.0."
                if spanish else "Grok Video 1.5 needs a starting image. For text to video, choose Veo 3.1 Lite in Studio. For text to image, use Grok Image 2.0.")
        html = re.sub(r'<p>(?:Generate stunning AI videos|Crea increíbles videos|Grok AI is xAI|Grok AI es el modelo)[^<]*</p>', '<p>' + note + '</p>', html)
        html = re.sub(r'<p>(?:Describe your vision in words|Describe tu visión en palabras)[^<]*</p>',
                      '<p>Veo 3.1 Lite · ' + ('Empieza con una descripción.' if spanish else 'Start with a written scene.') + '</p>', html)
        html = html.replace('href="/studio?mode=video"', 'href="/studio?model=veo-3-1"')
    html = re.sub(r'<meta property="og:title" content="[^"]*"', '<meta property="og:title" content="' + title + '"', html)
    html = re.sub(r'<meta property="og:description" content="[^"]*"', '<meta property="og:description" content="' + escape(intro) + '"', html)
    return re.sub(r'<meta name="description" content="[^"]*"', '<meta name="description" content="' + escape(intro) + '"', html)
