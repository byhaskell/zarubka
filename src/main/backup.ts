import { randomBytes } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, readdir, rename, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'

const KEEP = 14
const NAME = /^zarubka-backup-\d{4}-\d{2}-\d{2}\.zrb$/
const TEMP = /^zarubka-backup-\d{4}-\d{2}-\d{2}\.zrb\.[0-9a-f]{12}\.tmp$/

const localDate = (d: Date): string =>
  [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')

/** Copies the (already encrypted) vault once per calendar day; returns the new file or null. */
export async function backupIfDue(
  vaultPath: string,
  dir: string,
  now: Date
): Promise<string | null> {
  const name = `zarubka-backup-${localDate(now)}.zrb`
  const target = join(dir, name)
  const files = await readdir(dir)
  // backups run one at a time, so any temp file here is left over from a crash
  for (const f of files.filter((f) => TEMP.test(f))) await rm(join(dir, f))
  const existing = files.filter((f) => NAME.test(f)).sort()
  if (existing.includes(name)) return null
  // copy under a temp name first: a half-written file must never look like today's backup
  // random name + EXCL: never write through a symlink planted in a shared backup folder
  const tmp = `${target}.${randomBytes(6).toString('hex')}.tmp`
  try {
    await copyFile(vaultPath, tmp, constants.COPYFILE_EXCL)
    await rename(tmp, target)
  } catch (err) {
    await rm(tmp, { force: true })
    throw err
  }
  const all = [...existing, name].sort()
  for (const old of all.slice(0, Math.max(0, all.length - KEEP))) await rm(join(dir, old))
  return target
}

async function latestBackupTime(dir: string): Promise<string | undefined> {
  const latest = (await readdir(dir))
    .filter((f) => NAME.test(f))
    .sort()
    .pop()
  return latest && (await stat(join(dir, latest))).mtime.toISOString()
}

let queue: Promise<unknown> = Promise.resolve()
let status: { at?: string; error?: string } = {}

/** Runs backups one at a time and remembers the outcome for the settings screen. */
export function queueBackup(vaultPath: string, dir: string, now: Date): Promise<string | null> {
  const run = queue.then(async () => {
    try {
      const file = await backupIfDue(vaultPath, dir, now)
      status = { at: await latestBackupTime(dir) }
      return file
    } catch (err) {
      status = { ...status, error: (err as Error).message }
      return null
    }
  })
  queue = run
  return run
}

export const backupStatus = (): { at?: string; error?: string } => status
