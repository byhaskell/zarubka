import { useTranslation } from 'react-i18next'
import type { Language } from '../../../shared/i18n'
import { switchLanguage } from '../i18n'

const LANGUAGES: Language[] = ['uk', 'en']

export function LanguageSwitch(): React.JSX.Element {
  const { t, i18n } = useTranslation()
  return (
    <fieldset className="language-switch" aria-label={t('language.label')}>
      {LANGUAGES.map((lang) => (
        <button
          key={lang}
          type="button"
          className="lang-option"
          aria-pressed={i18n.language === lang}
          onClick={() => {
            if (i18n.language !== lang) switchLanguage(lang)
          }}
        >
          {t(`language.${lang}`)}
        </button>
      ))}
    </fieldset>
  )
}
