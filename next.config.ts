import type { NextConfig } from 'next';

const LEGACY_ORIGIN = (process.env.LEGACY_ORIGIN || '').replace(/\/+$/, '');

// Legacy Google-indexed routes preserved under Scheme B via transparent rewrites
// to legacy.aiimagevideo.io so zero indexed URLs 404 while old tool links stay
// completely hidden from the new navigation and UI.
const LEGACY_SEO_PREFIXES = [
  '/models',
  '/blog',
  '/explore',
  '/generated',
  '/ai-image-generator',
  '/ai-video-generator',
  '/image-to-video-generator',
  '/ai-product-image-generator',
  '/ai-product-video-generator',
  '/product-image-to-video',
  '/ai-ad-video-generator',
  '/gpt-4o-image-generator',
  '/grok-ai-generator',
  '/image-to-video-ai',
  '/text-to-video-ai',
  '/veo-3-video-generator',
  '/sora-2-video-generator',
  '/text-to-image',
  '/image-to-image',
  '/image-to-video',
  '/text-to-video',
  '/video-to-video',
  '/motion-control',
  '/video-upscale',
  '/ai-avatar',
  '/create-with-agent',
  '/zh',
  '/ja',
  '/ko',
  '/de',
  '/es',
  '/fr',
];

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
  async rewrites() {
    if (!LEGACY_ORIGIN || LEGACY_ORIGIN === process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, '')) {
      return [];
    }
    return {
      beforeFiles: [],
      afterFiles: [],
      fallback: LEGACY_SEO_PREFIXES.flatMap((prefix) => [
        {
          source: prefix,
          destination: `${LEGACY_ORIGIN}${prefix}`,
        },
        {
          source: `${prefix}/:path*`,
          destination: `${LEGACY_ORIGIN}${prefix}/:path*`,
        },
      ]),
    };
  },
};

export default nextConfig;
