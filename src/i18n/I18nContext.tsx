import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { AppLocale } from '../types';
import { TRANSLATIONS } from './translations';

export const LOCALE_STORAGE_KEY = 'business_locale_v1';
export const TIMEZONE_STORAGE_KEY = 'business_timezone_v1';
export const DEFAULT_TIMEZONE = 'America/Santo_Domingo';
const VALID_LOCALES: AppLocale[] = ['es-419', 'en', 'pt-BR', 'fr'];

interface I18nContextValue {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
  timezone: string;
  setTimezone: (tz: string) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  formatCurrency: (amount: number, currency?: string) => string;
  formatNumber: (value: number) => string;
  formatDateTime: (iso: string) => string;
  formatDate: (dateStr: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function loadInitialLocale(): AppLocale {
  if (typeof window === 'undefined') return 'es-419';
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved && VALID_LOCALES.includes(saved as AppLocale)) {
      return saved as AppLocale;
    }
  } catch {
    // Ignore storage errors
  }
  return 'es-419';
}

function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function loadInitialTimezone(): string {
  if (typeof window === 'undefined') return DEFAULT_TIMEZONE;
  try {
    const saved = window.localStorage.getItem(TIMEZONE_STORAGE_KEY);
    if (saved && isValidTimeZone(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_TIMEZONE;
}

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<AppLocale>(loadInitialLocale);
  const [timezone, setTimezoneState] = useState<string>(loadInitialTimezone);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Ignore storage errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
      const title = TRANSLATIONS[locale]['app.title'] || TRANSLATIONS['es-419']['app.title'];
      document.title = title;
    }
  }, [locale]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TIMEZONE_STORAGE_KEY, timezone);
    } catch {
      // Ignore storage errors
    }
  }, [timezone]);

  const setLocale = useCallback((next: AppLocale) => {
    if (VALID_LOCALES.includes(next)) {
      setLocaleState(next);
    }
  }, []);

  const setTimezone = useCallback((tz: string) => {
    if (isValidTimeZone(tz)) {
      setTimezoneState(tz);
    }
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      const dict = TRANSLATIONS[locale] || TRANSLATIONS['es-419'];
      let template = dict[key] ?? TRANSLATIONS['es-419'][key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          template = template.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        }
      }
      return template;
    },
    [locale]
  );

  const formatCurrency = useCallback(
    (amount: number, currency = 'USD') => {
      const safe = Number.isFinite(amount) ? amount : 0;
      try {
        return new Intl.NumberFormat(locale, {
          style: 'currency',
          currency,
          currencyDisplay: 'narrowSymbol',
          maximumFractionDigits: Number.isInteger(safe) ? 0 : 2,
        }).format(safe);
      } catch {
        return `$${safe.toLocaleString()}`;
      }
    },
    [locale]
  );

  const formatNumber = useCallback(
    (value: number) => {
      const safe = Number.isFinite(value) ? value : 0;
      try {
        return new Intl.NumberFormat(locale).format(safe);
      } catch {
        return String(safe);
      }
    },
    [locale]
  );

  const formatDateTime = useCallback(
    (iso: string) => {
      try {
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return iso;
        return new Intl.DateTimeFormat(locale, {
          timeZone: timezone,
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }).format(d);
      } catch {
        return iso;
      }
    },
    [locale, timezone]
  );

  const formatDate = useCallback(
    (dateStr: string) => {
      try {
        const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T12:00:00Z`);
        if (Number.isNaN(d.getTime())) return dateStr;
        return new Intl.DateTimeFormat(locale, {
          timeZone: timezone,
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }).format(d);
      } catch {
        return dateStr;
      }
    },
    [locale, timezone]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      timezone,
      setTimezone,
      t,
      formatCurrency,
      formatNumber,
      formatDateTime,
      formatDate,
    }),
    [locale, setLocale, timezone, setTimezone, t, formatCurrency, formatNumber, formatDateTime, formatDate]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
