import { useTranslation } from 'react-i18next'
import type { Language } from '../../../shared/i18n'
import { switchLanguage } from '../i18n'
import { FlagEn, FlagUk } from './icons'

const LANGUAGES: Language[] = ['uk', 'en']
const FLAGS: Record<Language, () => React.JSX.Element> = { uk: FlagUk, en: FlagEn }

export function LanguageSwitch(): React.JSX.Element {
  const { t, i18n } = useTranslation()
  return (
    <fieldset className="language-switch" aria-label={t('language.label')}>
      {LANGUAGES.map((lang) => {
        const Flag = FLAGS[lang]
        return (
          <button
            key={lang}
            type="button"
            lang={lang}
            className="lang-option"
            title={t(`language.${lang}`)}
            aria-pressed={i18n.language === lang}
            onClick={() => {
              // an unsaved choice changes nothing; another click tries again
              if (i18n.language !== lang) switchLanguage(lang).catch(() => {})
            }}
          >
            <Flag />
            <span className="visually-hidden">{t(`language.${lang}`)}</span>
          </button>
        )
      })}
    </fieldset>
  )
}
