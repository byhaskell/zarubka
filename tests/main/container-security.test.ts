import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, expect, test } from 'vitest'
import {
  type Container,
  createContainer,
  dekFromPassword,
  readData
} from '../../src/main/vault/container'
import { decodeBase64, newKdfParams, open, passwordKey, seal } from '../../src/main/vault/crypto'
import { readContainer, writeContainer } from '../../src/main/vault/file'

let c: Container
let dek: Buffer

beforeAll(async () => {
  ;({ container: c, dek } = await createContainer('pass1234', { a: 1 }))
})

const tmp = (): string => mkdtempSync(join(tmpdir(), 'zarubka-sec-'))

async function readBack(raw: string): Promise<Container | null> {
  const path = join(tmp(), 'v.zrb')
  writeFileSync(path, raw)
  return readContainer(path)
}
const rejects = (raw: string, message: string): Promise<void> =>
  expect(readBack(raw)).rejects.toThrow(message)
const flip = (b64: string): string => {
  const bytes = Buffer.from(b64, 'base64')
  bytes[0] ^= 1
  return bytes.toString('base64')
}

test('malformed JSON gives a controlled error', async () => {
  await rejects('{"version":1,', 'Corrupted vault file')
})

test('unknown container version is rejected', async () => {
  await rejects(JSON.stringify({ ...c, version: 2 }), 'Unsupported vault format')
})

test('non-canonical base64 in any field is rejected', async () => {
  await rejects(JSON.stringify({ ...c, data: { ...c.data, iv: `${c.data.iv}!` } }), 'Unsupported')
  await rejects(JSON.stringify({ ...c, data: { ...c.data, ct: ` ${c.data.ct}` } }), 'Unsupported')
  await rejects(JSON.stringify({ ...c, kdf: { ...c.kdf, salt: `${c.kdf.salt}\n` } }), 'Unsupported')
  await rejects(JSON.stringify({ ...c, data: { ...c.data, iv: 1 } }), 'Unsupported')
  expect(decodeBase64('QUJD')).toEqual(Buffer.from('ABC'))
  expect(decodeBase64('QUJD=')).toBeNull()
})

test('wrapped keys must be exactly 32 bytes and sealed boxes have no extra fields', async () => {
  const shortKey = { ...c.keyByPassword, ct: Buffer.alloc(16).toString('base64') }
  await rejects(JSON.stringify({ ...c, keyByPassword: shortKey }), 'Unsupported')
  await rejects(JSON.stringify({ ...c, data: { ...c.data, extra: 1 } }), 'Unsupported')
  await rejects(JSON.stringify({ ...c, keyByRecovery: null }), 'Unsupported')
})

test('a malformed wrapped key is an error, not a wrong password', async () => {
  const malformed = { ...c, keyByPassword: { ...c.keyByPassword, iv: 'AAAA' } }
  await expect(dekFromPassword(malformed, 'pass1234')).rejects.toThrow('Malformed sealed box')
})

test('passwordKey refuses bad KDF params on its own', async () => {
  await expect(passwordKey('x', { ...newKdfParams(), N: 2 ** 20 })).rejects.toThrow('KDF')
  await expect(passwordKey('x', { ...newKdfParams(), salt: 'AAAA' })).rejects.toThrow('KDF')
})

test('AES key must be 32 bytes; a failed tag check returns no plaintext', () => {
  expect(() => seal(Buffer.alloc(16), Buffer.from('x'))).toThrow()
  expect(() => open(Buffer.alloc(16), c.data)).toThrow()
  expect(() => open(dek, { ...c.data, ct: flip(c.data.ct) })).toThrow()
  expect(() => open(dek, { ...c.data, tag: flip(c.data.tag) })).toThrow()
})

test('damaged ciphertext: the right password still cannot read the data', async () => {
  const damaged = { ...c, data: { ...c.data, ct: flip(c.data.ct) } }
  const key = await dekFromPassword(damaged, 'pass1234')
  expect(key).not.toBeNull()
  expect(() => readData(damaged, key as Buffer)).toThrow()
})

test('a failed write leaves no temp file and keeps the old vault', async () => {
  const dir = tmp()
  mkdirSync(join(dir, 'v.zrb'))
  await expect(writeContainer(join(dir, 'v.zrb'), c)).rejects.toThrow()
  expect(readdirSync(dir)).toEqual(['v.zrb'])
})

test('writing over a symlink replaces the link, never the file it points to', async () => {
  const dir = tmp()
  writeFileSync(join(dir, 'victim.txt'), 'keep me')
  symlinkSync(join(dir, 'victim.txt'), join(dir, 'v.zrb'))
  await writeContainer(join(dir, 'v.zrb'), c)
  expect(readFileSync(join(dir, 'victim.txt'), 'utf8')).toBe('keep me')
  expect(await readContainer(join(dir, 'v.zrb'))).toEqual(c)
})
