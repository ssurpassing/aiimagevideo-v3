import type { NextConfig } from 'next';
import guides from './src/lib/seo/guide-paths.json';

// Restrict rewrites to exported pages. Group sibling slugs so other requests
// don't have to walk a separate routing rule for every translated article.
const groups = new Map<string, string[]>();
for (const path of guides) {
  const slash = path.lastIndexOf('/');
  const parent = path.slice(0, slash);
  const slugs = groups.get(parent) ?? [];
  slugs.push(path.slice(slash + 1));
  groups.set(parent, slugs);
}

const nextConfig: NextConfig = {
  output: 'standalone',
  serverExternalPackages: ['ai', '@ai-sdk/provider-utils'],
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'r2.aiimagevideo.io' },
      { protocol: 'https', hostname: '*.r2.dev' },
      { protocol: 'https', hostname: 'cms-assets.youmind.com' },
      { protocol: 'https', hostname: 'github.com' },
      { protocol: 'https', hostname: 'pbs.twimg.com' },
    ],
  },
  async redirects() {
    return [
      { source: '/:lang(zh|ja|ko|fr|de|es)', destination: '/', permanent: true },
      { source: '/:lang(zh|ja|ko|fr|de|es)/pricing', destination: '/pricing', permanent: true },
      { source: '/guide-pages/:path*.html', destination: '/:path*', permanent: true },
      { source: '/ai-image', destination: '/studio?mode=image', permanent: true },
      { source: '/my-creations', destination: '/assets', permanent: true },
    ];
  },
  async rewrites() {
    // afterFiles resolves V3 static pages first and legacy guides before
    // Next's dynamic /models/[slug] route. No remote fallback or old API.
    return {
      beforeFiles: [],
      afterFiles: Array.from(groups, ([parent, slugs]) => ({
        source: parent + '/:slug(' + slugs.join('|') + ')',
        destination: '/guide-pages' + parent + '/:slug.html',
      })),
      fallback: [],
    };
  },
};

export default nextConfig;
