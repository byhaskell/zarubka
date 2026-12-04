import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import { i18nOptions, type Language } from '../../shared/i18n'

const i18n = i18next.createInstance()
i18n.use(initReactI18next).init(i18nOptions('uk'))

export default i18n

export async function applyLanguage(lang: Language): Promise<void> {
  await i18n.changeLanguage(lang)
  document.documentElement.lang = lang
}

/** Main stores the choice and rebuilds the tray; the window follows at once. */
export async function switchLanguage(lang: Language): Promise<void> {
  await window.zarubka.setLanguage(lang)
  await applyLanguage(lang)
}
