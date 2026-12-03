import { expect, test } from 'vitest'
import { isWeakPassword } from '../../src/renderer/src/screens/password'

test('common words with digits or symbols around them are weak', () => {
  for (const p of ['Password1!', 'qwerty123', 'пароль2024', 'Zarubka#1'])
    expect(isWeakPassword(p)).toBe(true)
})

test('short or repetitive passwords are weak', () => {
  for (const p of ['12345678', 'abcdefgh', 'мійпароль', 'aaaaaaaa1', 'abababab'])
    expect(isWeakPassword(p)).toBe(true)
})

test('long or varied passwords are not flagged', () => {
  for (const p of ['Tr0ub4dor&3', 'correct horse battery staple', 'кіт-пес-миша-сир', 'zK8#pQ2!'])
    expect(isWeakPassword(p)).toBe(false)
})
