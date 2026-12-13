import { Suspense } from 'react';
import { UsageEvents } from '@/components/UsageEvents';
import type { Metadata } from 'next';
import { LocaleProvider } from '@/components/LocaleProvider';
import { getHtmlLang } from '@/lib/i18n/locale';
import { getServerLocale } from '@/lib/i18n/server';
import { isStagingHost } from '@/lib/seo/catalog';
import { MODEL_COUNTS } from '@/lib/ai/model-catalog';
import './globals.css';

const appBaseUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://aiimagevideo.io';
const staging = isStagingHost(appBaseUrl);

export const metadata: Metadata = {
  title: {
    default: `AIImageVideo · AI Visual & Video Director Studio (Nano Banana 3, Veo 3.1, Kling 4.0)`,
    template: '%s | AIImageVideo',
  },
  description: `Stop guessing prompts. Direct studio-grade commercial images & 4K videos across ${MODEL_COUNTS.total} flagship models (Nano Banana 3, Seedream 5.5, GPT Image 2.6, Veo 3.1 Lite, HappyWan, Kling 4.0) with an AI Creative Director Agent and daily Playbook Library.`,
  metadataBase: new URL(appBaseUrl),
  robots: staging
    ? { index: false, follow: false }
    : { index: true, follow: true },
  openGraph: {
    type: 'website',
    siteName: 'AIImageVideo',
    title: 'AIImageVideo · AI Visual & Video Director Studio',
    description: `Daily-harvested visual playbooks + Spatial Project Board Agent + 1-click rendering across ${MODEL_COUNTS.total} flagship AI image & 4K video models.`,
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialLocale = await getServerLocale();

  return (
    <html lang={getHtmlLang(initialLocale)}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Noto+Sans+SC:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"
        />
      </head>
      <body className="min-h-screen bg-[#F9F8F4] text-[#141413] antialiased selection:bg-[#FEF08A] selection:text-[#141413]">
        <LocaleProvider initialLocale={initialLocale}><Suspense fallback={null}><UsageEvents /></Suspense>{children}</LocaleProvider>
      </body>
    </html>
  );
}
