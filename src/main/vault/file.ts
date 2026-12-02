import { randomBytes } from 'node:crypto'
import { open, readdir, readFile, rename, stat, unlink } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { Container } from './container'
import { type Sealed, validKdfParams } from './crypto'

const IV_BYTES = 12
const TAG_BYTES = 16
const base64Bytes = (v: unknown): number =>
  typeof v === 'string' ? Buffer.from(v, 'base64').length : -1

const isSealed = (s: Sealed | undefined): boolean =>
  base64Bytes(s?.iv) === IV_BYTES && typeof s?.ct === 'string' && base64Bytes(s.tag) === TAG_BYTES

export async function readContainer(
  path: string,
  maxBytes = Number.POSITIVE_INFINITY
): Promise<Container | null> {
  let raw: string
  try {
    if ((await stat(path)).size > maxBytes) throw new Error(`File is too large: ${path}`)
    raw = await readFile(path, 'utf8')
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw err
  }
  const c = JSON.parse(raw) as Container
  if (
    c?.version !== 1 ||
    !validKdfParams(c.kdf) ||
    !isSealed(c.keyByPassword) ||
    !isSealed(c.data) ||
    (c.keyByRecovery !== undefined && !isSealed(c.keyByRecovery))
  )
    throw new Error(`Unsupported vault format: ${path}`)
  return c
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
  const tmp = tempName(path)
  // 'wx' fails on an existing path, so a planted symlink is never followed
  const handle = await open(tmp, 'wx', 0o600)
  try {
    await handle.writeFile(JSON.stringify(c), 'utf8')
    await handle.sync()
  } finally {
    await handle.close()
  }
  try {
    await rename(tmp, path)
  } catch (err) {
    await unlink(tmp).catch(() => {})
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
