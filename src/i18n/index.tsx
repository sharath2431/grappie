// Tiny translation system: useI18n() gives t('setup.title') in the current UI language.
// The choice is remembered in the browser (localStorage).
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Language } from '../../shared/types';
import { en, type Dict } from './en';
import { de } from './de';

export const dictionaries: Record<Language, Dict> = { en, de };
const STORAGE_KEY = 'grappie-ui-language';

/** Reads 'a.b.c' from a nested object. */
function lookup(dict: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>((obj, part) => (obj && typeof obj === 'object' ? (obj as Record<string, unknown>)[part] : undefined), dict);
}

/** Replaces {{name}} with values. */
export function format(text: string, vars?: Record<string, string | number>) {
  return vars ? text.replace(/\{\{(\w+)\}\}/g, (_, name) => String(vars[name] ?? '')) : text;
}

export function translate(language: Language, key: string, vars?: Record<string, string | number>): string {
  const value = lookup(dictionaries[language], key) ?? lookup(en, key);
  return typeof value === 'string' ? format(value, vars) : key;
}

function initialLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'de') return saved;
  } catch {
    /* storage blocked: fall back to the browser language */
  }
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('de') ? 'de' : 'en';
}

interface I18n {
  language: Language;
  setLanguage: (l: Language) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  list: (key: string) => string[];
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLang] = useState<Language>(initialLanguage);

  // Tell the browser (and screen readers) which language the page is in — also on the first load.
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((l: Language) => {
    setLang(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo<I18n>(
    () => ({
      language,
      setLanguage,
      t: (key, vars) => translate(language, key, vars),
      list: (key) => {
        const v = lookup(dictionaries[language], key);
        return Array.isArray(v) ? (v as string[]) : [];
      },
    }),
    [language, setLanguage],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
