import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test } from 'vitest'
import { Session } from '../../src/main/session'
import { createContainer } from '../../src/main/vault/container'
import { readContainer, writeContainer } from '../../src/main/vault/file'

let path: string
beforeEach(() => {
  path = join(mkdtempSync(join(tmpdir(), 'zarubka-sess-')), 'vault.zrb')
})

const DATE = '2026-12-02T00:00:00.000Z'

async function vaultWith(data: unknown): Promise<{ recoveryKey: string; dek: Buffer }> {
  const { container, recoveryKey, dek } = await createContainer('pass1234', data)
  await writeContainer(path, container)
  return { recoveryKey, dek }
}

test('a vault from 0.1 (no trash, no markdownHighlight) still opens', async () => {
  await vaultWith({
    projects: [{ id: 'a', name: 'A', content: 'x', createdAt: DATE, updatedAt: DATE }],
    tags: [{ name: 'доступи', icon: '🔑', color: '#d97706' }],
    settings: { autoLockMinutes: 10 }
  })
  const s = new Session(path)
  expect((await s.unlockWithPassword('pass1234'))?.projects[0].name).toBe('A')
  expect(s.isUnlocked()).toBe(true)
})

test('invalid decrypted data: unlock fails, session stays locked, file untouched', async () => {
  await vaultWith({ projects: 'nope', tags: [], settings: { autoLockMinutes: 10 } })
  const before = readFileSync(path, 'utf8')
  const s = new Session(path)
  await expect(s.unlockWithPassword('pass1234')).rejects.toThrow('Vault data is damaged')
  expect(s.isUnlocked()).toBe(false)
  expect(() => s.dek()).toThrow('locked')
  expect(readFileSync(path, 'utf8')).toBe(before)
})

test('recovery on invalid data does not rotate the password or the file', async () => {
  const { recoveryKey } = await vaultWith({ projects: [], tags: [], settings: {} })
  const before = readFileSync(path, 'utf8')
  const s = new Session(path)
  await expect(s.recover(recoveryKey, 'newpass99')).rejects.toThrow('Vault data is damaged')
  expect(s.isUnlocked()).toBe(false)
  expect(readFileSync(path, 'utf8')).toBe(before)
})

test('wrong key for biometric unlock → null and the given key is wiped', async () => {
  await vaultWith({ projects: [], tags: [], settings: { autoLockMinutes: 10 } })
  const s = new Session(path)
  const wrong = Buffer.alloc(32, 7)
  expect(await s.unlockWithDek(wrong)).toBeNull()
  expect(wrong.equals(Buffer.alloc(32))).toBe(true)
  expect(s.isUnlocked()).toBe(false)
})

test('right key but damaged data on biometric unlock is an error, not "stale"', async () => {
  const { dek } = await vaultWith({ projects: 1, tags: [], settings: { autoLockMinutes: 10 } })
  await expect(new Session(path).unlockWithDek(dek)).rejects.toThrow('Vault data is damaged')
})

test('lock right after save: the write still lands whole, the key is wiped', async () => {
  const s = new Session(path)
  const { data } = await s.setup('pass1234')
  const key = s.dek()
  const project = { id: 'p', name: 'last', content: 'text', createdAt: DATE, updatedAt: DATE }
  const saving = s.save({ ...data, projects: [project] })
  s.lock()
  await saving
  expect(key.equals(Buffer.alloc(32))).toBe(true)
  expect(await readContainer(path)).not.toBeNull()
  const reopened = await new Session(path).unlockWithPassword('pass1234')
  expect(reopened?.projects.map((p) => p.name)).toEqual(['last'])
})
