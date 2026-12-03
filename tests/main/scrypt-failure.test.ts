import { expect, test, vi } from 'vitest'

vi.mock('node:crypto', async (importOriginal) => ({
  ...(await importOriginal<typeof import('node:crypto')>()),
  scrypt: (...args: unknown[]) => (args.at(-1) as (err: Error) => void)(new Error('out of memory'))
}))

const { newKdfParams, passwordKey } = await import('../../src/main/vault/crypto')

test('a scrypt failure rejects instead of yielding a key', async () => {
  await expect(passwordKey('pass1234', newKdfParams())).rejects.toThrow('out of memory')
})
