import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { setLanguage } from '../../src/main/i18n'
import { Session } from '../../src/main/session'
import { newKdfParams, passwordKey } from '../../src/main/vault/crypto'
import { emptyVaultData, type Project } from '../../src/shared/types'

let path: string
const proj = (name: string): Project => ({
  id: name,
  name,
  content: '',
  createdAt: '2026-12-02T00:00:00.000Z',
  updatedAt: '2026-12-02T00:00:00.000Z'
})

beforeEach(() => {
  path = join(mkdtempSync(join(tmpdir(), 'zarubka-')), 'vault.zrb')
})

// the language is switched in memory; prefs.json is not part of these tests
vi.mock('../../src/main/prefs', () => ({ readPrefs: () => ({}), writePrefs: async () => {} }))

test('a vault created in English starts with the English built-in tags', async () => {
  await setLanguage('en')
  try {
    const s = new Session(join(mkdtempSync(join(tmpdir(), 'zarubka-en-')), 'vault.zrb'))
    const { data } = await s.setup('correct-horse')
    expect(data.tags).toEqual([
      { name: 'secrets', icon: '🔑', color: '#d97706' },
      { name: 'idea', icon: '💡', color: '#2563eb' }
    ])
  } finally {
    await setLanguage('uk')
  }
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
  expect((await new Session(path).unlockWithPassword('pass1234'))?.projects[0].name).toBe('A')
})

test('unlock drops images nothing points to', async () => {
  const s = new Session(path)
  const { data } = await s.setup('pass1234')
  const used = '0123456789abcdef'
  const project = { ...proj('A'), content: `![](att:${used})` }
  await s.save({
    ...data,
    projects: [project],
    attachments: { [used]: 'AAAA', fedcba9876543210: 'BBBB' }
  })
  s.lock()
  const reopened = await s.unlockWithPassword('pass1234')
  expect(reopened?.attachments).toEqual({ [used]: 'AAAA' })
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
  expect(r?.recoveryKey).toMatch(/^([A-Z2-7]{4}-){7}[A-Z2-7]{4}$/)
  expect(r?.recoveryKey).not.toBe(recoveryKey)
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

// changePassword runs two scrypts (verify old, wrap new); hit the window of the second one
let oneScrypt = 0
beforeAll(async () => {
  const t0 = Date.now()
  await passwordKey('probe', newKdfParams())
  oneScrypt = Date.now() - t0
})
const insideSecondScrypt = (): Promise<void> => new Promise((r) => setTimeout(r, oneScrypt * 1.5))

test('lock during changePassword never leaves an unopenable vault', async () => {
  const s = new Session(path)
  await s.setup('pass1234')
  const change = s.changePassword('pass1234', 'newpass99').catch(() => false)
  await insideSecondScrypt()
  s.lock()
  await change
  const fresh = new Session(path)
  const data =
    (await fresh.unlockWithPassword('pass1234')) ?? (await fresh.unlockWithPassword('newpass99'))
  expect(data).not.toBeNull()
})

test('save during changePassword is not rolled back', async () => {
  const s = new Session(path)
  const { data } = await s.setup('pass1234')
  const change = s.changePassword('pass1234', 'newpass99')
  await insideSecondScrypt()
  await s.save({ ...data, projects: [proj('fresh')] })
  expect(await change).toBe(true)
  s.lock()
  const reopened = await new Session(path).unlockWithPassword('newpass99')
  expect(reopened?.projects.map((p) => p.name)).toEqual(['fresh'])
})

test('settle waits for an in-flight write', async () => {
  const s = new Session(path)
  const { data } = await s.setup('pass1234')
  void s.save({ ...data, projects: [proj('last')] })
  await s.settle()
  s.lock()
  const reopened = await new Session(path).unlockWithPassword('pass1234')
  expect(reopened?.projects.map((p) => p.name)).toEqual(['last'])
})

test('unlocking without a vault and saving while locked are errors', async () => {
  const s = new Session(path)
  await expect(s.unlockWithPassword('pass1234')).rejects.toThrow('Vault does not exist')
  await expect(s.save(emptyVaultData())).rejects.toThrow('Vault is locked')
})

test('a failed write does not block the writes after it', async () => {
  const s = new Session(path)
  const { data } = await s.setup('pass1234')
  rmSync(dirname(path), { recursive: true })
  await expect(s.save({ ...data, projects: [proj('lost')] })).rejects.toThrow()
  await expect(s.settle()).resolves.toBeUndefined()
  mkdirSync(dirname(path))
  await s.save({ ...data, projects: [proj('B')] })
  s.lock()
  expect((await s.unlockWithPassword('pass1234'))?.projects[0].name).toBe('B')
})
