import { afterEach } from 'vitest'
import i18n from '../src/renderer/src/i18n'

// every test starts in Ukrainian, the language the existing tests are written in
afterEach(async () => {
  await i18n.changeLanguage('uk')
})
