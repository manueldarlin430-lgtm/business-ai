import React from 'react';
import { Globe } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { LOCALE_OPTIONS } from '../i18n/translations';
import type { AppLocale } from '../types';

interface LanguageSelectorProps {
  compact?: boolean;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({ compact = false }) => {
  const { locale, setLocale, t } = useI18n();

  return (
    <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900/80 border border-slate-700/80 px-2.5 min-h-[38px] shrink-0 focus-within:border-cyan-400 focus-within:ring-1 focus-within:ring-cyan-400/40">
      <Globe className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
      <label className="sr-only" htmlFor={compact ? 'lang-select-compact' : 'lang-select-full'}>
        {t('app.languageAria')}
      </label>
      <select
        id={compact ? 'lang-select-compact' : 'lang-select-full'}
        aria-label={t('app.languageAria')}
        value={locale}
        onChange={(e) => setLocale(e.target.value as AppLocale)}
        className="bg-transparent text-xs font-medium text-slate-100 focus:outline-none cursor-pointer pr-1"
      >
        {LOCALE_OPTIONS.map((opt) => (
          <option
            key={opt.code}
            value={opt.code}
            className="bg-[#0b1126] text-slate-100"
          >
            {compact ? opt.shortLabel : opt.label}
          </option>
        ))}
      </select>
    </div>
  );
};
