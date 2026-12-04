import { expect, test } from 'vitest'
import { failure } from '../../src/renderer/src/failure'
import i18n from '../../src/renderer/src/i18n'

test('a rejection that is not an Error is shown as text', () => {
  expect(failure('disk full')).toBe('Не вдалося: disk full')
})

test('the prefix follows the interface language', async () => {
  await i18n.changeLanguage('en')
  expect(failure(new Error("Error invoking remote method 'zarubka:save': Error: disk full"))).toBe(
    'Failed: disk full'
  )
})
