import { appendFileSync, mkdtempSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { open } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, expect, test, vi } from 'vitest'
import {
  type Container,
  createContainer,
  createExportContainer,
  dekFromPassword,
  dekFromRecovery,
  readData,
  withData,
  withNewRecovery,
  withPassword
} from '../../src/main/vault/container'
import {
  MAX_VAULT_BYTES,
  readContainer,
  removeStaleTemps,
  writeContainer
} from '../../src/main/vault/file'

let c: Container
let dek: Buffer
let recoveryKey: string

async function dekOf(container: Container, password: string): Promise<Buffer> {
  const key = await dekFromPassword(container, password)
  if (!key) throw new Error('wrong password')
  return key
}

beforeAll(async () => {
  ;({ container: c, dek, recoveryKey } = await createContainer('pass1234', { a: 1 }))
})

test('open by password, wrong password → null', async () => {
  expect(readData(c, await dekOf(c, 'pass1234'))).toEqual({ a: 1 })
  expect(await dekFromPassword(c, 'wrong')).toBeNull()
})

test('recovery key: format, tolerant parsing', () => {
  expect(recoveryKey).toMatch(/^([A-Z2-7]{4}-){7}[A-Z2-7]{4}$/)
  const messy = recoveryKey.toLowerCase().replace(/-/g, ' ')
  expect(dekFromRecovery(c, messy)?.equals(dek)).toBe(true)
  expect(dekFromRecovery(c, 'AAAA-BBBB')).toBeNull()
})

test('withPassword: new works, old fails, data unchanged', async () => {
  const c2 = await withPassword(c, dek, 'newpass99')
  expect(await dekFromPassword(c2, 'pass1234')).toBeNull()
  expect(readData(c2, await dekOf(c2, 'newpass99'))).toEqual({ a: 1 })
})

test('withNewRecovery invalidates old key', () => {
  const { container: c2, recoveryKey: k2 } = withNewRecovery(c, dek)
  expect(dekFromRecovery(c2, recoveryKey)).toBeNull()
  expect(dekFromRecovery(c2, k2)?.equals(dek)).toBe(true)
})

test('withData uses fresh IV', () => {
  expect(withData(c, dek, { a: 1 }).data.iv).not.toBe(withData(c, dek, { a: 1 }).data.iv)
})

test('export container has no recovery', async () => {
  const e = await createExportContainer('x12345678', { projects: [] })
  expect(e.keyByRecovery).toBeUndefined()
  expect(readData(e, await dekOf(e, 'x12345678'))).toEqual({ projects: [] })
})

test('file: missing → null, roundtrip, corrupt → throws, no tmp left', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'zarubka-'))
  expect(await readContainer(join(dir, 'none.zrb'))).toBeNull()
  await writeContainer(join(dir, 'v.zrb'), c)
  expect(await readContainer(join(dir, 'v.zrb'))).toEqual(c)
  expect(readdirSync(dir)).toEqual(['v.zrb'])
  writeFileSync(join(dir, 'bad.zrb'), '{oops')
  await expect(readContainer(join(dir, 'bad.zrb'))).rejects.toThrow()
})

test('file: rejects KDF params outside the allowed range', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'zarubka-'))
  for (const kdf of [
    { ...c.kdf, p: 64 },
    { ...c.kdf, N: 2 ** 20 },
    { ...c.kdf, N: 100000 },
    { ...c.kdf, salt: 'AAAA' }
  ]) {
    writeFileSync(join(dir, 'k.zrb'), JSON.stringify({ ...c, kdf }))
    await expect(readContainer(join(dir, 'k.zrb'))).rejects.toThrow('Unsupported vault format')
  }
})

test('truncated GCM tag is rejected', () => {
  const short = {
    ...c.data,
    tag: Buffer.from(c.data.tag, 'base64').subarray(0, 4).toString('base64')
  }
  expect(() => readData({ ...c, data: short }, dek)).toThrow()
})

test('file: refuses to read a file over the size limit', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'zarubka-'))
  await writeContainer(join(dir, 'v.zrb'), c)
  await expect(readContainer(join(dir, 'v.zrb'), 10)).rejects.toThrow('too large')
  expect(await readContainer(join(dir, 'v.zrb'), 1024 * 1024)).toEqual(c)
})

test('file: bytes appended after the size check are not read', async () => {
  const path = join(mkdtempSync(join(tmpdir(), 'zarubka-')), 'v.zrb')
  await writeContainer(path, c)
  const handle = await open(path, 'r')
  const proto = Object.getPrototypeOf(handle)
  await handle.close()
  const realStat = proto.stat
  const grow = vi.spyOn(proto, 'stat').mockImplementationOnce(async function (this: unknown) {
    const st = await realStat.call(this)
    appendFileSync(path, 'x'.repeat(1024 * 1024))
    return st
  })
  try {
    expect(await readContainer(path, 1024 * 1024)).toEqual(c)
  } finally {
    grow.mockRestore()
  }
})

test.skipIf(process.platform === 'win32')('file: a symlink is read like its target', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'zarubka-'))
  await writeContainer(join(dir, 'v.zrb'), c)
  symlinkSync(join(dir, 'v.zrb'), join(dir, 'link.zrb'))
  expect(await readContainer(join(dir, 'link.zrb'))).toEqual(c)
  symlinkSync(join(dir, 'gone.zrb'), join(dir, 'dangling.zrb'))
  expect(await readContainer(join(dir, 'dangling.zrb'))).toBeNull()
})

test.skipIf(process.platform === 'win32')(
  'file: a device that never ends is not read',
  async () => {
    // /dev/zero reports size 0, so only a read capped at the checked size stops
    await expect(readContainer('/dev/zero')).rejects.toThrow('Corrupted vault file')
  }
)

test('file: refuses to write a vault it could not read back', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'zarubka-'))
  const size = vi.spyOn(Buffer, 'byteLength').mockReturnValueOnce(MAX_VAULT_BYTES + 1)
  await expect(writeContainer(join(dir, 'v.zrb'), c)).rejects.toThrow('too large')
  size.mockRestore()
  expect(readdirSync(dir)).toEqual([])
})

test('file: on Windows the write skips the folder fsync', async () => {
  const platform = process.platform
  Object.defineProperty(process, 'platform', { value: 'win32' })
  try {
    const dir = mkdtempSync(join(tmpdir(), 'zarubka-'))
    await writeContainer(join(dir, 'v.zrb'), c)
    expect(await readContainer(join(dir, 'v.zrb'))).toEqual(c)
  } finally {
    Object.defineProperty(process, 'platform', { value: platform })
  }
})

test('removeStaleTemps deletes only crash leftovers of that file', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'zarubka-'))
  for (const f of ['v.zrb', 'v.zrb.0123456789ab.tmp', 'v.zrb.tmp', 'other.zrb.0123456789ab.tmp'])
    writeFileSync(join(dir, f), 'x')
  await removeStaleTemps(join(dir, 'v.zrb'))
  expect(readdirSync(dir).sort()).toEqual(['other.zrb.0123456789ab.tmp', 'v.zrb', 'v.zrb.tmp'])
})

test('file: rejects sealed fields with a wrong IV or tag length', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'zarubka-'))
  const short = (b64: string): string =>
    Buffer.from(b64, 'base64').subarray(0, 8).toString('base64')
  for (const data of [
    { ...c.data, iv: short(c.data.iv) },
    { ...c.data, tag: short(c.data.tag) }
  ]) {
    writeFileSync(join(dir, 's.zrb'), JSON.stringify({ ...c, data }))
    await expect(readContainer(join(dir, 's.zrb'))).rejects.toThrow('Unsupported vault format')
  }
})
