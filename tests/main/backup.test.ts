import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'
import { backupIfDue, backupStatus, queueBackup } from '../../src/main/backup'

let vault: string
let dir: string
const day = (d: number): Date => new Date(2026, 11, d, 12)

beforeEach(() => {
  const root = mkdtempSync(join(tmpdir(), 'zarubka-'))
  vault = join(root, 'vault.zrb')
  writeFileSync(vault, 'encrypted')
  dir = mkdtempSync(join(tmpdir(), 'zarubka-backups-'))
})

test('one copy per day, copied byte for byte', async () => {
  const first = join(dir, 'zarubka-backup-2026-12-02.zrb')
  expect(await backupIfDue(vault, dir, day(2))).toBe(first)
  expect(readFileSync(first, 'utf8')).toBe('encrypted')
  expect(await backupIfDue(vault, dir, day(2))).toBeNull()
  expect(await backupIfDue(vault, dir, day(3))).toBe(join(dir, 'zarubka-backup-2026-12-03.zrb'))
})

test('keeps the 14 newest backups and never touches other files', async () => {
  writeFileSync(join(dir, 'notes.txt'), 'mine')
  for (let d = 1; d <= 16; d++) await backupIfDue(vault, dir, day(d))
  const files = readdirSync(dir).sort()
  expect(files).toContain('notes.txt')
  expect(files.filter((f) => f.startsWith('zarubka-backup-'))).toHaveLength(14)
  expect(files).not.toContain('zarubka-backup-2026-12-02.zrb')
  expect(files).toContain('zarubka-backup-2026-12-16.zrb')
})

test('concurrent requests produce one complete backup and no temp files', async () => {
  const results = await Promise.all([
    queueBackup(vault, dir, day(5)),
    queueBackup(vault, dir, day(5))
  ])
  expect(results.filter(Boolean)).toHaveLength(1)
  expect(readdirSync(dir)).toEqual(['zarubka-backup-2026-12-05.zrb'])
  expect(readFileSync(join(dir, 'zarubka-backup-2026-12-05.zrb'), 'utf8')).toBe('encrypted')
  expect(backupStatus().at).toBeDefined()
})

test('a failing folder is reported, not swallowed', async () => {
  await queueBackup(vault, join(dir, 'missing'), day(6))
  expect(backupStatus().error).toBeTruthy()
})

test('after a restart, status shows when the existing backup was made, not the check time', async () => {
  await backupIfDue(vault, dir, day(8))
  vi.resetModules()
  const fresh = await import('../../src/main/backup')
  const checkedAt = new Date(2026, 11, 8, 23)
  await fresh.queueBackup(vault, dir, checkedAt)
  expect(fresh.backupStatus().at).toBeDefined()
  expect(fresh.backupStatus().at).not.toBe(checkedAt.toISOString())
})

test('removes temp files a crashed backup left behind', async () => {
  writeFileSync(join(dir, 'zarubka-backup-2026-12-01.zrb.0123456789ab.tmp'), 'half')
  writeFileSync(join(dir, 'notes.tmp'), 'mine')
  await backupIfDue(vault, dir, day(2))
  expect(readdirSync(dir).sort()).toEqual(['notes.tmp', 'zarubka-backup-2026-12-02.zrb'])
})

test('a failed copy leaves no temp file behind', async () => {
  await expect(backupIfDue(join(dir, 'no-vault.zrb'), dir, day(9))).rejects.toThrow()
  expect(readdirSync(dir)).toEqual([])
})
