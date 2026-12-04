import { randomBytes } from 'node:crypto'
import { open, readdir, rename, rm, unlink } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { Container } from './container'
import { KEY_BYTES, type Sealed, sealedParts, validKdfParams } from './crypto'

// half of V8's ~512 MB string limit: a bigger container could not be stringified or parsed at all
export const MAX_VAULT_BYTES = 256 * 1024 * 1024
const SEALED_KEYS = ['ct', 'iv', 'tag'].join()

const isSealed = (s: Sealed | undefined): boolean =>
  typeof s === 'object' &&
  s !== null &&
  Object.keys(s).sort().join() === SEALED_KEYS &&
  sealedParts(s) !== null

const isWrappedKey = (s: Sealed | undefined): boolean =>
  isSealed(s) && sealedParts(s as Sealed)?.ct.length === KEY_BYTES

export function isContainer(c: unknown): c is Container {
  const v = c as Container
  return (
    typeof v === 'object' &&
    v !== null &&
    v.version === 1 &&
    validKdfParams(v.kdf) &&
    isWrappedKey(v.keyByPassword) &&
    (v.keyByRecovery === undefined || isWrappedKey(v.keyByRecovery)) &&
    isSealed(v.data)
  )
}

// size and bytes come from one open handle, and the read stops at that size: a file swapped or
// grown after the check, or a device that never ends, cannot push more than maxBytes into memory
async function readUpTo(path: string, maxBytes: number): Promise<string> {
  const handle = await open(path, 'r')
  try {
    const { size } = await handle.stat()
    if (size > maxBytes) throw new Error(`File is too large: ${path}`)
    const { bytesRead, buffer } = await handle.read(Buffer.alloc(size), 0, size, 0)
    return buffer.toString('utf8', 0, bytesRead)
  } finally {
    await handle.close()
  }
}

export async function readContainer(
  path: string,
  maxBytes = MAX_VAULT_BYTES
): Promise<Container | null> {
  let raw: string
  try {
    raw = await readUpTo(path, maxBytes)
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw err
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (err) {
    throw new Error(`Corrupted vault file: ${path}`, { cause: err })
  }
  if (!isContainer(parsed)) throw new Error(`Unsupported vault format: ${path}`)
  return parsed
}

const tempName = (path: string): string => `${path}.${randomBytes(6).toString('hex')}.tmp`
const isTempOf = (base: string, name: string): boolean =>
  name.startsWith(`${base}.`) && /^[0-9a-f]{12}\.tmp$/.test(name.slice(base.length + 1))

/** Deletes temp files that a crash left next to `path`; safe only while nothing writes it. */
export async function removeStaleTemps(path: string): Promise<void> {
  const base = basename(path)
  const dir = dirname(path)
  for (const name of await readdir(dir)) if (isTempOf(base, name)) await unlink(join(dir, name))
}

export async function writeContainer(path: string, c: Container): Promise<void> {
  const json = JSON.stringify(c)
  // refuse now rather than write a vault that readContainer would never open again
  if (Buffer.byteLength(json) > MAX_VAULT_BYTES) throw new Error('Vault is too large to save')
  const tmp = tempName(path)
  try {
    // 'wx' fails on an existing path, so a planted symlink is never followed
    const handle = await open(tmp, 'wx', 0o600)
    try {
      await handle.writeFile(json, 'utf8')
      await handle.sync()
    } finally {
      await handle.close()
    }
    await rename(tmp, path)
  } catch (err) {
    await rm(tmp, { force: true })
    throw err
  }
  await syncDir(dirname(path))
}

// makes the rename itself survive a power loss; Windows cannot open a directory for fsync
async function syncDir(dir: string): Promise<void> {
  if (process.platform === 'win32') return
  const handle = await open(dir, 'r')
  try {
    await handle.sync()
  } finally {
    await handle.close()
  }
}
