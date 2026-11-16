import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { MESSAGES, SUPPORTED_LOCALES } from './translations';

const STORAGE_KEY = 'logsy.locale';
const I18nContext = createContext(null);

function initialLocale() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && Object.hasOwn(SUPPORTED_LOCALES, saved)) return saved;
  } catch { /* storage disabled */ }
  const preferred = typeof navigator !== 'undefined' ? navigator.language?.slice(0, 2).toLowerCase() : 'it';
  return Object.hasOwn(SUPPORTED_LOCALES, preferred) ? preferred : 'it';
}

export function I18nProvider({ children }) {
  const [locale, setLocale] = useState(initialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
    try { localStorage.setItem(STORAGE_KEY, locale); } catch { /* private browsing */ }
  }, [locale]);

  const value = useMemo(() => ({
    locale,
    setLocale: (next) => {
      if (Object.hasOwn(SUPPORTED_LOCALES, next)) setLocale(next);
    },
    t: (key) => MESSAGES[locale]?.[key] ?? key,
    formatDate: (date, options) => new Intl.DateTimeFormat(locale, options).format(date),
  }), [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n requires I18nProvider');
  return context;
}
