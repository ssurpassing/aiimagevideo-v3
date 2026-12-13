import type { MetadataRoute } from 'next';
import { getAppBaseUrl } from '@/lib/db';
import { isStagingHost } from '@/lib/seo/catalog';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const base = getAppBaseUrl();

  // Prevent staging subdomains (e.g. v3.aiimagevideo.io) from stealing Google rankings
  // from the primary production domain aiimagevideo.io. Automatically unlocks on production!
  if (isStagingHost(base)) {
    return {
      rules: [
        {
          userAgent: '*',
          disallow: '/',
        },
      ],
    };
  }

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/settings/', '/admin/', '/assets'],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
