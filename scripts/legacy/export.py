"""One-time export from the old public site. Run before DNS cutover, from V3 root.
python -m pip install requests beautifulsoup4
python scripts/legacy/export.py <cache-outside-repo> <legacy-repo>
Only public, anonymous HTML is read. No credentials or Supabase connection.
"""
import json
import re
import sys
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from html import escape
from pathlib import Path
from urllib.parse import urlsplit

import requests
from bs4 import BeautifulSoup, Tag, Comment

origin = "https://aiimagevideo.io"
out = Path("public/guide-pages")
locales = ["en", "zh", "ja", "ko", "fr", "de", "es"]
prefixes = [""] + ["/" + lang for lang in locales[1:]]
tools = {"text-to-image", "image-to-image", "text-to-video", "image-to-video",
         "motion-control", "video-to-video", "video-upscale", "ai-avatar", "create-with-agent"}
labels = json.loads(Path("scripts/legacy/labels.json").read_text(encoding="utf8"))


def split(path):
    parts = path.strip("/").split("/")
    if parts[0] in locales:
        return parts[0], "/".join(parts[1:])
    return "en", "/".join(parts)


def studio(slug):
    video = re.search("video|motion-control|seedance|veo-|kling-|wan-|hailuo|runway|vidu|pixverse|omni|minimax|grok-imagine-1-5-preview|sora-2", slug)
    return "/studio?mode=video" if video and "kling-4-0-image" not in slug and "minimax-h3-image" not in slug else "/studio?mode=image"


def media_url(url):
    if re.fullmatch(r"https://r2\.aiimagevideo\.io/[a-zA-Z0-9/_.%+-]+", url):
        return escape(url)
    return ""


def render(path, source, available):
    lang, slug = split(path)
    # Drop hydration payloads and client scripts before parsing large documents.
    source = re.sub(r"<script\b[^>]*>.*?</script>", "", source, flags=re.S | re.I)
    page = BeautifulSoup(source, "html.parser")
    title = escape(page.title.get_text(" ", strip=True))
    description = page.select_one('meta[name="description"]')
    desc = escape(description.get("content", "")) if description else ""
    heading = escape(page.h1.get_text(" ", strip=True)) if page.h1 else title.split(" - ")[0]
    target = studio(slug)
    cta, notice, prices, examples = labels[lang]
    prefix = "" if lang == "en" else "/" + lang
    body = page.select_one("main main") or page.select_one("div.h-screen.w-screen") or page.body
    if slug in tools and slug not in ("ai-avatar", "create-with-agent"):
        panel = body.find("div").find_all("div", recursive=False)
        if len(panel) < 2:
            raise ValueError("Missing tool article " + path)
        body = panel[1]
        sections = body.find_all("section", recursive=False)
        if sections and sections[-1].button:
            sections[-1].decompose()  # CTA originally scrolled back to the removed generator
        for section in body.find_all("section", recursive=False):
            if section.select_one("button[aria-expanded]") or section.get_text(strip=True).startswith("Questions, answered"):
                section.decompose()  # accordion answers were loaded by the former client

    elif slug.startswith("blog/") and body.article:
        body = body.article
    elif slug == "explore":
        body = body.h1.find_parent("div", class_="bg-background") or body
    for tag in body.select("header,footer,nav,aside,script,style,svg,noscript,form,input,textarea,select,iframe,template,h1,[hidden],.fixed"):
        tag.decompose()

    def link(href):
        if href.startswith("mailto:") and re.fullmatch(r"mailto:[\w.+-]+@aiimagevideo\.io", href):
            return href
        if not href or href.startswith("#"):
            return ""
        url = urlsplit(href)
        if url.netloc not in ("", "aiimagevideo.io", "www.aiimagevideo.io"):
            return href if url.scheme == "https" else ""
        dest = url.path.rstrip("/") or "/"
        _, leaf = split(dest)
        if leaf in tools or leaf in ("ai-image", "sign-in", "sign-up", "my-creations", "chat"):
            return studio(leaf)
        if leaf in ("pricing", "settings/billing"):
            return "/pricing"
        if not leaf:
            return "/"
        if dest in available or dest in ("/models", "/studio", "/playbooks"):
            return dest
        if leaf.startswith("generated/"):
            return target
        return ""

    def clean(t):
        if isinstance(t, Comment):
            return ""
        if not isinstance(t, Tag):
            return escape(str(t))
        name = t.name
        if name == "img":
            src = media_url(t.get("src", ""))
            if not src:
                return ""
            return f'<img loading="lazy" src="{src}" alt="{escape(t.get("alt", ""))}">'
        if name == "video":
            src = media_url(t.get("src") or (t.source or {}).get("src", ""))
            poster = media_url(t.get("poster", ""))
            preview = f' poster="{poster}"' if poster else ""
            return f'<video controls playsinline preload="none"{preview} src="{src}"></video>' if src else ""
        if name in ("button", "source", "canvas"):
            return ""
        if name == "a" and t.get("href", "").startswith("#") and t.find_parent(["h2", "h3", "h4"]):
            return ""
        if name == "br":
            return "<br>"
        inside = "".join(clean(c) for c in t.children)
        if not inside.strip():
            return ""
        if name == "a":
            dest = link(t.get("href", ""))
            if dest.startswith("/studio") and not t.find_parent(["p", "li", "td"]) and not t.h3:
                return f'<a class="start" href="{dest}">{inside.strip() or cta} →</a>'
            if dest:
                return f'<a href="{escape(dest)}">{inside}</a>'
            return inside
        if name == "article" and slug == "explore":
            mode = "/studio?mode=video" if t.video else "/studio?mode=image"
            return f'<article>{inside}<a class="start" href="{mode}">{cta} →</a></article>'
        if name in ("div", "section") and "grid" in t.get("class", []) and len(t.find_all(recursive=False)) >= 2:
            return f'<div class="tiles">{inside}</div>'
        if name in ("div", "span") and len(t.find_all(recursive=False)) == 1 and not t.find(string=True, recursive=False):
            return inside
        if name in "h2 h3 h4 h5 h6 p div section article ul ol li a b strong small em blockquote code pre table thead tbody tr td th details summary dl dt dd figure figcaption time".split() and name != "a":
            return f"<{name}>{inside}</{name}>"
        return inside + " "

    content = clean(body)
    if slug == "ai-avatar":
        content = f'<p>{desc}</p><div class="tiles">' + "".join(
            f'<a href="{prefix}/{tool}">{tool.replace("-", " ").title()}</a>'
            for tool in ["image-to-image", "image-to-video", "text-to-image"]) + "</div>"
    if slug == "create-with-agent":
        content = f'<p>{desc}</p><div class="tiles">' + "".join(clean(t) for t in body.select("img")[:12]) + "</div>"
    canonical = origin + path
    alternates = "".join(f'<link rel="alternate" hreflang="{loc}" href="{origin}{pre}/{slug}">'
                         for loc, pre in zip(locales, prefixes) if pre + "/" + slug in available)
    action = f'<a class="start" href="{target}">{cta} →</a>'
    banner = "" if slug in ("about", "contact", "terms-of-service", "refund-policy", "privacy-policy") else f'<p class="notice">{notice} <a href="/pricing">{prices}</a></p>'
    return f"""<!doctype html>
<html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title><meta name="description" content="{desc}">
<link rel="canonical" href="{canonical}">{alternates}
<meta property="og:title" content="{title}"><meta property="og:description" content="{desc}"><meta property="og:url" content="{canonical}">
<link rel="stylesheet" href="/guides.css"></head>
<body><header><div><a class="brand" href="/">AIImageVideo</a><nav><a href="{prefix}/blog">Blog</a><a href="/pricing">{prices}</a></nav>{action}</div></header>
<main><div class="hero"><h1>{heading}</h1>{banner}{action}</div>
<div class="copy">{content}</div>
<footer><a href="/playbooks">{examples}</a>{action}</footer></main></body></html>
"""


def convert(path, file, available):
    from commercial import enhance
    result = enhance(path, render(path, file.read_text(encoding="utf8"), available))
    dest = out / (path[1:] + ".html")
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text("\n".join(line.rstrip() for line in result.splitlines()) + "\n", encoding="utf8")


def export(cache, old):
    cache.mkdir(parents=True, exist_ok=True)
    xml = cache / "sitemap.xml"
    if not xml.exists():
        response = requests.get(origin + "/sitemap.xml", timeout=25)
        response.raise_for_status()
        xml.write_bytes(response.content)
    urls = {urlsplit(t.text).path for t in ET.parse(xml).findall(".//{*}loc")}
    if "/models" not in urls or "/blog" not in urls:
        raise ValueError("Expected the pre-cutover sitemap")
    for folder, base in [("pages", "/"), ("posts", "/blog/")]:
        for p in (old / "content" / folder).glob("*.mdx"):
            if "." not in p.stem:
                urls.update(pre + base + p.stem for pre in prefixes)
    ids = re.findall("    id: '([^']+)'", Path("src/lib/ai/model-catalog.ts").read_text(encoding="utf8"))
    native = {"/models/" + re.sub("[^a-z0-9]+", "-", key) for key in ids} | {"/models"}
    paths = sorted(urls - set(prefixes) - {p + "/pricing" for p in prefixes} - native)

    def download(path):
        if not re.fullmatch(r"(/[a-z0-9-]+)+", path):
            raise ValueError(path)
        file = cache / (path.strip("/").replace("/", "__") + ".html")
        if not file.exists():
            response = requests.get(origin + path, timeout=25, allow_redirects=False)
            if response.status_code != 200 or b"<html" not in response.content:
                raise ValueError((path, response.status_code))
            file.write_bytes(response.content)
            time.sleep(.35)
        return file

    with ThreadPoolExecutor(4) as pool:
        files = list(pool.map(download, paths))
    with ProcessPoolExecutor(4) as pool:
        list(pool.map(convert, paths, files, [urls | native] * len(paths)))
    Path("src/lib/seo/guide-paths.json").write_text(json.dumps(paths, indent=2) + "\n", encoding="utf8")
    print(len(paths), "static pages")


if __name__ == "__main__":
    export(Path(sys.argv[1]), Path(sys.argv[2]))
