import { afterEach, expect, test, vi } from 'vitest'
import { generatePassword } from '../../src/renderer/src/editor/generatePassword'

const GROUPS = [/[A-Z]/, /[a-z]/, /[0-9]/, /[!#%+\-=?@^_]/]

/** Feeds getRandomValues one byte at a time from the queue. */
function randomBytes(queue: number[]): void {
  vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation(
    <T extends ArrayBufferView | null>(array: T) => {
      ;(array as unknown as Uint8Array)[0] = queue.shift() as number
      return array
    }
  )
}

afterEach(() => vi.restoreAllMocks())

test('a password is 20 characters of letters, digits and shell-safe symbols, with every group in it', () => {
  for (let i = 0; i < 200; i++) {
    const password = generatePassword()
    expect(password).toMatch(/^[A-Za-z0-9!#%+\-=?@^_]{20}$/)
    for (const group of GROUPS) expect(password).toMatch(group)
  }
})

// 72 characters: a byte from 216 up would make the first 40 of them more likely
test('random bytes past the last whole round of the alphabet are drawn again', () => {
  randomBytes([216, 255, 0, 26, 52, 62, ...Array(16).fill(1)])
  expect(generatePassword()).toBe(`Aa0!${'B'.repeat(16)}`)
})

test('a password missing a group is drawn again as a whole', () => {
  randomBytes([...Array(20).fill(0), 0, 26, 52, 62, ...Array(16).fill(1)])
  expect(generatePassword()).toBe(`Aa0!${'B'.repeat(16)}`)
})
