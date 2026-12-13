'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getHtmlLang, ADMIN_LOCALE_COOKIE, adminLocale, LOCALE_COOKIE, type Locale } from '@/lib/i18n/locale';
import { MESSAGES, type UiDictionary } from '@/lib/i18n/messages';

type LocaleContextValue = {
  locale: Locale;
  t: UiDictionary;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
};

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'en',
  t: MESSAGES.en,
  setLocale: () => {},
  toggleLocale: () => {},
});

export function LocaleProvider({
  initialLocale,
  admin = false,
  children,
}: {
  initialLocale: Locale;
  admin?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const setLocale = useCallback(
    (next: Locale) => {
      if (admin) {
        const selected = adminLocale(next);
        setLocaleState(selected);
        document.cookie = `${ADMIN_LOCALE_COOKIE}=${selected}; path=/admin; max-age=31536000; samesite=lax`;
        return;
      }
      setLocaleState(next);
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = getHtmlLang(next);
      router.refresh();
    },
    [router, admin]
  );

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'en' ? 'zh' : 'en');
  }, [locale, setLocale]);

  return (
    <LocaleContext.Provider
      value={{ locale, t: MESSAGES[locale] || MESSAGES.en, setLocale, toggleLocale }}
    >
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}
