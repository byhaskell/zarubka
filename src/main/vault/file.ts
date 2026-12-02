import { randomBytes } from 'crypto'
import { open, readFile, rename, unlink } from 'fs/promises'
import type { Container } from './container'

export async function readContainer(path: string): Promise<Container | null> {
  let raw: string
  try {
    raw = await readFile(path, 'utf8')
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw err
  }
  const c = JSON.parse(raw) as Container
  if (c?.version !== 1 || !c.kdf || !c.keyByPassword || !c.data)
    throw new Error(`Unsupported vault format: ${path}`)
  return c
}

export async function writeContainer(path: string, c: Container): Promise<void> {
  const tmp = `${path}.${randomBytes(6).toString('hex')}.tmp`
  const handle = await open(tmp, 'w', 0o600)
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
}
