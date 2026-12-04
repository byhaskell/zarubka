import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'

// records every key dekFromPassword hands out, so the tests can check it was wiped
const returned: (Buffer | null)[] = []
vi.mock('../../src/main/vault/container', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../src/main/vault/container')>()
  return {
    ...real,
    dekFromPassword: async (...args: Parameters<typeof real.dekFromPassword>) => {
      const dek = await real.dekFromPassword(...args)
      returned.push(dek)
      return dek
    }
  }
})

const { Session } = await import('../../src/main/session')

let path: string
beforeEach(() => {
  path = join(mkdtempSync(join(tmpdir(), 'zarubka-dek-')), 'vault.zrb')
  returned.length = 0
})

const zeroed = (b: Buffer | null): boolean => b?.equals(Buffer.alloc(b.length)) === true

async function unlockedSession(): Promise<{ s: InstanceType<typeof Session>; key: Buffer }> {
  const s = new Session(path)
  await s.setup('pass1234')
  return { s, key: Buffer.from(s.dek()) }
}

test('changePassword wipes the verified key and leaves the session key intact', async () => {
  const { s, key } = await unlockedSession()
  expect(await s.changePassword('pass1234', 'newpass99')).toBe(true)
  expect(returned).toHaveLength(1)
  expect(zeroed(returned[0])).toBe(true)
  expect(returned[0]).not.toBe(s.dek())
  expect(s.dek().equals(key)).toBe(true)
  await s.save({ projects: [], tags: [], settings: { autoLockMinutes: 10 } })
  s.lock()
  expect(await new Session(path).unlockWithPassword('newpass99')).not.toBeNull()
})

test('changePassword with a wrong password hands out no key and keeps the session', async () => {
  const { s, key } = await unlockedSession()
  expect(await s.changePassword('wrong-pw', 'newpass99')).toBe(false)
  expect(returned).toEqual([null])
  expect(s.dek().equals(key)).toBe(true)
})

test('regenerateRecoveryKey wipes the verified key and leaves the session key intact', async () => {
  const { s, key } = await unlockedSession()
  const recoveryKey = await s.regenerateRecoveryKey('pass1234')
  expect(recoveryKey).toEqual(expect.any(String))
  expect(zeroed(returned[0])).toBe(true)
  expect(s.dek().equals(key)).toBe(true)
  s.lock()
  expect(await new Session(path).recover(recoveryKey as string, 'newpass99')).not.toBeNull()
})

test('regenerateRecoveryKey with a wrong password hands out no key and keeps the session', async () => {
  const { s, key } = await unlockedSession()
  expect(await s.regenerateRecoveryKey('wrong-pw')).toBeNull()
  expect(returned).toEqual([null])
  expect(s.dek().equals(key)).toBe(true)
})

test('the verified key is wiped even when the write fails', async () => {
  const { s, key } = await unlockedSession()
  rmSync(dirname(path), { recursive: true })
  await expect(s.regenerateRecoveryKey('pass1234')).rejects.toThrow()
  await expect(s.changePassword('pass1234', 'newpass99')).rejects.toThrow()
  expect(returned).toHaveLength(2)
  expect(returned.every(zeroed)).toBe(true)
  expect(s.dek().equals(key)).toBe(true)
})
