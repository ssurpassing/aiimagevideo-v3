'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { useLocale } from '@/components/LocaleProvider';
import { track } from '@/components/UsageEvents';
import { opsText } from '@/lib/i18n/ui-extra';

export default function NotFound() {
  const { locale } = useLocale();
  useEffect(() => track('notFound', location.pathname), []);
  return (
    <div className="grid min-h-[65vh] place-content-center gap-5 text-center">
      <h1 className="text-3xl font-semibold">404 · {opsText(locale, 'missing')}</h1>
      <Link className="underline" href="/">
        {opsText(locale, 'home')}
      </Link>
    </div>
  );
}
