import { mkdtempSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { beforeEach, expect, test } from 'vitest'
import { Session } from '../../src/main/session'
import type { Project } from '../../src/shared/types'

let path: string
const proj = (name: string): Project => ({
  id: name,
  name,
  content: '',
  createdAt: '',
  updatedAt: ''
})

beforeEach(() => {
  path = join(mkdtempSync(join(tmpdir(), 'zarubka-')), 'vault.zrb')
})

test('setup → locked → unlock → save persists', async () => {
  const s = new Session(path)
  expect(await s.status()).toBe('new')
  const { data } = await s.setup('pass1234')
  expect(await s.status()).toBe('unlocked')
  expect(data.tags.map((t) => t.name)).toEqual(['доступи', 'ідея'])
  await s.save({ ...data, projects: [proj('A')] })
  s.lock()
  expect(await s.status()).toBe('locked')
  expect((await new Session(path).unlockWithPassword('pass1234'))!.projects[0].name).toBe('A')
})

test('wrong password → null, stays locked', async () => {
  const s = new Session(path)
  await s.setup('pass1234')
  s.lock()
  expect(await s.unlockWithPassword('nope')).toBeNull()
  expect(await s.status()).toBe('locked')
})

test('corrupt vault is never treated as new', async () => {
  writeFileSync(path, 'garbage')
  const s = new Session(path)
  await expect(s.status()).rejects.toThrow()
  await expect(s.setup('pass1234')).rejects.toThrow()
  expect(readFileSync(path, 'utf8')).toBe('garbage')
})

test('setup refuses to overwrite an existing vault', async () => {
  await new Session(path).setup('pass1234')
  await expect(new Session(path).setup('other123')).rejects.toThrow()
})

test('recover sets new password and rotates recovery key', async () => {
  const s = new Session(path)
  const { recoveryKey } = await s.setup('pass1234')
  s.lock()
  const r = await s.recover(recoveryKey, 'newpass99')
  expect(r!.recoveryKey).not.toBe(recoveryKey)
  s.lock()
  expect(await s.recover(recoveryKey, 'x1234567')).toBeNull()
  expect(await s.unlockWithPassword('newpass99')).not.toBeNull()
})

test('unlockWithDek opens with the session key, rejects a wrong one', async () => {
  const s = new Session(path)
  await s.setup('pass1234')
  const key = Buffer.from(s.dek())
  s.lock()
  expect(await s.unlockWithDek(Buffer.alloc(32))).toBeNull()
  expect(await s.unlockWithDek(key)).not.toBeNull()
})

test('lock zeroes dek', async () => {
  const s = new Session(path)
  await s.setup('pass1234')
  const k = s.dek()
  s.lock()
  expect(k.every((b) => b === 0)).toBe(true)
  expect(() => s.dek()).toThrow()
})

test('changePassword / regenerateRecoveryKey reject wrong password', async () => {
  const s = new Session(path)
  await s.setup('pass1234')
  expect(await s.changePassword('nope', 'x1234567')).toBe(false)
  expect(await s.regenerateRecoveryKey('nope')).toBeNull()
  expect(await s.changePassword('pass1234', 'x1234567')).toBe(true)
  s.lock()
  expect(await s.unlockWithPassword('x1234567')).not.toBeNull()
})

test('isUnlocked reflects state synchronously', async () => {
  const s = new Session(path)
  expect(s.isUnlocked()).toBe(false)
  await s.setup('pass1234')
  expect(s.isUnlocked()).toBe(true)
  s.lock()
  expect(s.isUnlocked()).toBe(false)
})
