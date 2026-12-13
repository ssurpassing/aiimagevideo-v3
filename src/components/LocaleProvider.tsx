'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getHtmlLang, LOCALE_COOKIE, type Locale } from '@/lib/i18n/locale';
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
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const setLocale = useCallback(
    (next: Locale) => {
      setLocaleState(next);
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = getHtmlLang(next);
      router.refresh();
    },
    [router]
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
