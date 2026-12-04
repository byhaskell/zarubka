import i18next from 'i18next'
import { expect, test } from 'vitest'
import { i18nOptions, isLanguage, LOCALE, resolveLanguage } from '../../src/shared/i18n'
import { en } from '../../src/shared/locales/en'
import { uk } from '../../src/shared/locales/uk'

test.each([
  [undefined, ['uk'], 'uk'],
  [undefined, ['en-GB'], 'en'],
  [undefined, ['ru-UA', 'en-US'], 'en'],
  [undefined, [], 'en'],
  [undefined, ['de-DE', 'uk-UA'], 'uk'],
  ['uk', ['en-US'], 'uk'],
  ['en', ['uk-UA'], 'en'],
  ['fr', ['uk-UA'], 'uk']
])('resolveLanguage(%j, %j) = %s', (saved, system, want) => {
  expect(resolveLanguage(saved, system)).toBe(want)
})

test('isLanguage accepts only uk and en', () => {
  expect(isLanguage('uk')).toBe(true)
  expect(isLanguage('en')).toBe(true)
  for (const v of ['UK', 'de', '', 1, null, undefined]) expect(isLanguage(v)).toBe(false)
})

function leafPaths(o: object, prefix = ''): string[] {
  return Object.entries(o).flatMap(([k, v]) =>
    typeof v === 'string' ? [`${prefix}${k}`] : leafPaths(v, `${prefix}${k}.`)
  )
}

test('en has every key uk has, and only those', () => {
  expect(leafPaths(en).sort()).toEqual(leafPaths(uk).sort())
})

test('dates use the locale of the interface language', () => {
  expect(LOCALE).toEqual({ uk: 'uk-UA', en: 'en-US' })
})

test('an instance from i18nOptions translates synchronously', () => {
  const i18n = i18next.createInstance()
  i18n.init(i18nOptions('en'))
  expect(i18n.t('language.label')).toBe('Language')
  i18n.changeLanguage('uk')
  expect(i18n.t('language.label')).toBe('Мова')
})
