export type Locale = 'en' | 'zh' | 'es' | 'ja' | 'ko' | 'fr';

export const ADMIN_LOCALE_COOKIE = 'aiiv_admin_locale';
export const adminLocale = (choice?: string) => choice === 'en' ? 'en' : 'zh';
export const LOCALE_COOKIE = 'aiiv_locale';

export const SUPPORTED_LOCALES: Array<{
  code: Locale;
  short: string;
  native: string;
  htmlLang: string;
}> = [
  { code: 'en', short: 'EN', native: 'English', htmlLang: 'en' },
  { code: 'zh', short: '中文', native: '简体中文', htmlLang: 'zh-CN' },
  { code: 'es', short: 'ES', native: 'Español', htmlLang: 'es' },
  { code: 'ja', short: '日本語', native: '日本語', htmlLang: 'ja' },
  { code: 'ko', short: '한국어', native: '한국어', htmlLang: 'ko' },
  { code: 'fr', short: 'FR', native: 'Français', htmlLang: 'fr' },
];

const VALID_CODES = new Set<string>(SUPPORTED_LOCALES.map((l) => l.code));

export function normalizeLocale(raw?: string | null): Locale {
  if (!raw) return 'en';
  const base = raw.toLowerCase().split(/[-_]/)[0];
  return VALID_CODES.has(base) ? (base as Locale) : 'en';
}

export function getHtmlLang(locale: Locale): string {
  return SUPPORTED_LOCALES.find((l) => l.code === locale)?.htmlLang || 'en';
}
