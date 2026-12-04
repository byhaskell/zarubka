import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'

let userData: string
let system: string[]
vi.mock('electron', () => ({
  app: { getPath: () => userData, getPreferredSystemLanguages: () => system }
}))

const { currentLanguage, initLanguage, setLanguage, t } = await import('../../src/main/i18n')
const file = (): string => join(userData, 'prefs.json')

beforeEach(() => {
  userData = mkdtempSync(join(tmpdir(), 'zarubka-i18n-'))
  system = ['uk-UA']
})

test('before start-up the main process speaks Ukrainian', () => {
  expect(currentLanguage()).toBe('uk')
  expect(t('language.label')).toBe('Мова')
})

test('a saved choice wins over the system languages', () => {
  writeFileSync(file(), '{"language":"en"}')
  initLanguage()
  expect(currentLanguage()).toBe('en')
  expect(t('language.label')).toBe('Language')
})

test('with no saved choice the language comes from the system', () => {
  system = ['de-DE', 'uk-UA']
  initLanguage()
  expect(currentLanguage()).toBe('uk')
  system = ['de-DE']
  initLanguage()
  expect(currentLanguage()).toBe('en')
})

test('setLanguage switches at once and is remembered', async () => {
  writeFileSync(file(), '{"globalShortcut":false}')
  await setLanguage('en')
  expect(currentLanguage()).toBe('en')
  expect(JSON.parse(readFileSync(file(), 'utf8'))).toEqual({
    globalShortcut: false,
    language: 'en'
  })
  await setLanguage('uk')
  expect(t('language.label')).toBe('Мова')
})
