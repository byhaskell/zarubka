import { mkdtempSync, statSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

let clipboardText = ''
let clipboardItem: Record<string, string> = {}
let readFails = false
let openPaths: string[] = []

vi.mock('electron', () => ({
  ClipboardItem: class {
    constructor(readonly items: Record<string, string>) {}
  },
  clipboard: {
    write: async ([item]: { items: Record<string, string> }[]) => {
      clipboardItem = item.items
      clipboardText = item.items['text/plain']
    },
    readText: async () => {
      if (readFails) throw new Error('clipboard busy')
      return clipboardText
    },
    clear: () => {
      clipboardText = ''
    }
  },
  dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: openPaths }) },
  shell: {}
}))

// the language is switched in memory; prefs.json is not part of these tests
vi.mock('../../src/main/prefs', () => ({ readPrefs: () => ({}), writePrefs: async () => {} }))

const files = await import('../../src/main/files')
const { setLanguage } = await import('../../src/main/i18n')
const { createExportContainer } = await import('../../src/main/vault/container')
const { MAX_VAULT_BYTES, writeContainer } = await import('../../src/main/vault/file')
const win = {} as never
const dir = (): string => mkdtempSync(join(tmpdir(), 'zarubka-files-'))

beforeEach(() => {
  clipboardText = ''
  readFails = false
})

describe('clipboard', () => {
  afterEach(() => vi.useRealTimers())

  test('a copied secret is marked for clipboard history managers to skip', async () => {
    await files.copyRecoveryKey('secret')
    expect(clipboardItem).toEqual({
      'text/plain': 'secret',
      'electron application/osclipboard;format="org.nspasteboard.ConcealedType"': '',
      'electron application/osclipboard;format="ExcludeClipboardContentFromMonitorProcessing"': '',
      'electron application/osclipboard;format="x-kde-passwordManagerHint"': 'secret'
    })
  })

  test('a second copy restarts the countdown; the old timer does not clear it early', async () => {
    vi.useFakeTimers()
    await files.copyRecoveryKey('first')
    await vi.advanceTimersByTimeAsync(30_000)
    await files.copyRecoveryKey('second')
    await vi.advanceTimersByTimeAsync(30_000)
    expect(clipboardText).toBe('second')
    await vi.advanceTimersByTimeAsync(30_000)
    expect(clipboardText).toBe('')
  })

  test('text the user copied afterwards is left alone', async () => {
    vi.useFakeTimers()
    await files.copyRecoveryKey('secret')
    clipboardText = 'mine'
    await vi.advanceTimersByTimeAsync(60_000)
    expect(clipboardText).toBe('mine')
    await files.clearCopiedRecoveryKey()
    expect(clipboardText).toBe('mine')
  })

  test('clearing on lock never throws, and clears when the clipboard cannot be read', async () => {
    await files.copyRecoveryKey('secret')
    readFails = true
    await expect(files.clearCopiedRecoveryKey()).resolves.toBeUndefined()
    expect(clipboardText).toBe('')
    expect(files.hasCopiedRecoveryKey()).toBe(false)
  })
})

// Windows has no POSIX permission bits to check
test.skipIf(process.platform === 'win32')(
  'private files end up 0600 even when they already existed with wider rights',
  async () => {
    const path = join(dir(), 'notes.md')
    writeFileSync(path, 'old', { mode: 0o644 })
    await files.writePrivateFile(path, 'new')
    expect(statSync(path).mode & 0o777).toBe(0o600)
  }
)

test('text import: too many files, a too big file or too much in total is refused', async () => {
  const d = dir()
  const make = (name: string, size: number): string => {
    const p = join(d, name)
    writeFileSync(p, '')
    truncateSync(p, size)
    return p
  }
  openPaths = Array.from({ length: 501 }, (_, i) => make(`n${i}.md`, 1))
  await expect(files.importTextFiles(win)).rejects.toThrow('500')
  openPaths = [make('big.md', 16 * 1024 * 1024 + 1)]
  await expect(files.importTextFiles(win)).rejects.toThrow('big.md')
  openPaths = Array.from({ length: 5 }, (_, i) => make(`t${i}.md`, 14 * 1024 * 1024))
  await expect(files.importTextFiles(win)).rejects.toThrow('Разом')
  openPaths = [make('ok.md', 0)]
  expect((await files.importTextFiles(win)).count).toBe(1)
})

test('import limits are explained in English when the interface is', async () => {
  const d = dir()
  const make = (name: string, size: number): string => {
    const p = join(d, name)
    writeFileSync(p, '')
    truncateSync(p, size)
    return p
  }
  await setLanguage('en')
  try {
    openPaths = Array.from({ length: 501 }, (_, i) => make(`n${i}.md`, 1))
    await expect(files.importTextFiles(win)).rejects.toThrow('Up to 500 files at a time')
    openPaths = [make('big.md', 16 * 1024 * 1024 + 1)]
    await expect(files.importTextFiles(win)).rejects.toThrow(
      'big.md: the file is larger than 16 MB'
    )
    openPaths = Array.from({ length: 5 }, (_, i) => make(`t${i}.md`, 14 * 1024 * 1024))
    await expect(files.importTextFiles(win)).rejects.toThrow(
      'Together the files are larger than 64 MB'
    )
  } finally {
    await setLanguage('uk')
  }
})

test('encrypted import: wrong password keeps the file for a retry', async () => {
  const path = join(dir(), 'e.zrbx')
  await writeContainer(path, await createExportContainer('right123', { projects: [] }))
  openPaths = [path]
  await files.pickEncryptedFile(win)
  expect(await files.importEncrypted('wrong123')).toBeNull()
  // an export from before images has no attachments field
  expect(await files.importEncrypted('right123')).toEqual({ projects: [], attachments: {} })
})

test('encrypted import: a file larger than 64 MB is not refused for its size', async () => {
  const path = join(dir(), 'big.zrbx')
  writeFileSync(path, '')
  truncateSync(path, 64 * 1024 * 1024 + 1)
  openPaths = [path]
  await files.pickEncryptedFile(win)
  await expect(files.importEncrypted('x')).rejects.toThrow('Corrupted vault file')
})

test('encrypted import: data that is not an export is refused and the file forgotten', async () => {
  const path = join(dir(), 'e.zrbx')
  await writeContainer(path, await createExportContainer('right123', { projects: 'x' }))
  openPaths = [path]
  await files.pickEncryptedFile(win)
  await expect(files.importEncrypted('right123')).rejects.toThrow('Not a Zarubka export')
  expect(await files.importEncrypted('right123')).toBeNull()
})

test('encrypted import: a file over the size limit is refused before parsing', async () => {
  const path = join(dir(), 'huge.zrbx')
  writeFileSync(path, '')
  truncateSync(path, MAX_VAULT_BYTES + 1)
  openPaths = [path]
  await files.pickEncryptedFile(win)
  await expect(files.importEncrypted('x')).rejects.toThrow('too large')
})
