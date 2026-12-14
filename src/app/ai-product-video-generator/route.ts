import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { publishedSections } from '@/lib/ops/published';

export const dynamic = 'force-dynamic';

const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export async function GET() {
  const [original, sections] = await Promise.all([
    readFile(join(process.cwd(), 'public/guide-pages/ai-product-video-generator.html'), 'utf8'),
    publishedSections(),
  ]);
  const section = sections.find(item => item.target === '/ai-product-video-generator');
  const block = section
    ? '<section><h2>' + escape(section.heading) + '</h2><p>' + escape(section.intro) +
      '</p><p>' + escape(section.example) + '</p></section>'
    : '';
  return new Response(original.replace('<div class="copy">', () => '<div class="copy">' + block), {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
