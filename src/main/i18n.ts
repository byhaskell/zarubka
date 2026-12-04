import { app } from 'electron'
import i18next, { type TFunction } from 'i18next'
import { i18nOptions, type Language, resolveLanguage } from '../shared/i18n'
import { readPrefs, writePrefs } from './prefs'

const i18n = i18next.createInstance()
i18n.init(i18nOptions('uk'))

export const t: TFunction = i18n.t.bind(i18n)

export function initLanguage(): void {
  i18n.changeLanguage(resolveLanguage(readPrefs().language, app.getPreferredSystemLanguages()))
}

export function currentLanguage(): Language {
  return i18n.language as Language
}

export async function setLanguage(lang: Language): Promise<void> {
  await writePrefs({ language: lang })
  await i18n.changeLanguage(lang)
}
