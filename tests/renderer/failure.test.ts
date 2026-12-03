import { expect, test } from 'vitest'
import { failure } from '../../src/renderer/src/failure'

test('a rejection that is not an Error is shown as text', () => {
  expect(failure('disk full')).toBe('Не вдалося: disk full')
})
