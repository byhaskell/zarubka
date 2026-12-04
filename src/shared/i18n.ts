import type { InitOptions } from 'i18next'
import { en } from './locales/en'
import { uk } from './locales/uk'

export type Language = 'uk' | 'en'

export const LOCALE: Record<Language, string> = { uk: 'uk-UA', en: 'en-US' }

export function isLanguage(v: unknown): v is Language {
  return v === 'uk' || v === 'en'
}

/** The saved choice wins; otherwise the first of the system's languages we have, else English. */
export function resolveLanguage(saved: unknown, system: string[]): Language {
  if (isLanguage(saved)) return saved
  for (const tag of system) {
    const base = tag.split('-')[0].toLowerCase()
    if (isLanguage(base)) return base
  }
  return 'en'
}

export function i18nOptions(lng: Language): InitOptions {
  return {
    lng,
    resources: { uk: { translation: uk }, en: { translation: en } },
    initAsync: false,
    // React escapes text itself; main uses the strings in menus and dialogs, not HTML
    interpolation: { escapeValue: false }
  }
}
