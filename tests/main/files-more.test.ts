import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'

type DialogResult = { canceled: boolean; filePath?: string; filePaths: string[] }
let result: DialogResult
const dialogOptions: { title: string; defaultPath?: string }[] = []
const trashed: string[] = []

vi.mock('electron', () => ({
  clipboard: {},
  dialog: {
    showOpenDialog: async (_win: unknown, options: { title: string }) => {
      dialogOptions.push(options)
      return result
    },
    showSaveDialog: async (_win: unknown, options: { title: string; defaultPath: string }) => {
      dialogOptions.push(options)
      return result
    }
  },
  shell: {
    trashItem: async (path: string) => {
      trashed.push(path)
    }
  }
}))

// the language is switched in memory; prefs.json is not part of these tests
vi.mock('../../src/main/prefs', () => ({ readPrefs: () => ({}), writePrefs: async () => {} }))

const files = await import('../../src/main/files')
const { setLanguage } = await import('../../src/main/i18n')
const win = {} as never
const cancelled: DialogResult = { canceled: true, filePaths: [] }
const saveAs = (filePath: string): DialogResult => ({ canceled: false, filePath, filePaths: [] })
const open = (...filePaths: string[]): DialogResult => ({ canceled: false, filePaths })

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'zarubka-files-more-'))
  dialogOptions.length = 0
  trashed.length = 0
})

test('the recovery key file is written only when a path was chosen, readable by the user only', async () => {
  result = cancelled
  await files.saveRecoveryKeyFile(win, 'RK-1')
  result = { canceled: false, filePaths: [] }
  await files.saveRecoveryKeyFile(win, 'RK-1')
  const path = join(dir, 'key.txt')
  result = saveAs(path)
  await files.saveRecoveryKeyFile(win, 'RK-1')
  expect(readFileSync(path, 'utf8')).toBe('Zarubka: ключ відновлення\n\nRK-1\n')
  if (process.platform !== 'win32') expect(statSync(path).mode & 0o777).toBe(0o600)
})

test('dialog titles, filters and the recovery key file follow the interface language', async () => {
  await setLanguage('en')
  try {
    const path = join(dir, 'key.txt')
    result = saveAs(path)
    await files.saveRecoveryKeyFile(win, 'RK-1')
    expect(readFileSync(path, 'utf8')).toBe('Zarubka: recovery key\n\nRK-1\n')
    result = cancelled
    await files.importTextFiles(win)
    await files.pickEncryptedFile(win)
    await files.exportMarkdown(win, 'n', 'x')
    await files.exportEncrypted(win, 'n', [], {}, 'pw')
    await files.pickBackupDir(win)
    expect(dialogOptions.map((o) => o.title)).toEqual([
      'Save recovery key',
      'Import notes',
      'Import encrypted file',
      'Export to Markdown',
      'Export to encrypted file',
      'Auto-backup folder'
    ])
    expect(JSON.stringify(dialogOptions)).not.toMatch(/[а-яіїєґ]/i)
  } finally {
    await setLanguage('uk')
  }
})

test('markdown export suggests a file name without path characters', async () => {
  result = cancelled
  expect(await files.exportMarkdown(win, 'a/b\\c:d*e?"f<g>h|', 'x')).toBe(false)
  expect(await files.exportMarkdown(win, '   ', 'x')).toBe(false)
  expect(dialogOptions.map((o) => o.defaultPath)).toEqual(['a-b-c-d-e--f-g-h-.md', 'zarubka.md'])
  const path = join(dir, 'note.md')
  result = saveAs(path)
  expect(await files.exportMarkdown(win, 'note', '# hi')).toBe(true)
  expect(readFileSync(path, 'utf8')).toBe('# hi')
})

test('an encrypted export opens again with its password and keeps the subproject links and images', async () => {
  const projects = [
    { id: 'a', name: 'A', content: 'one' },
    { id: 'b', parentId: 'a', name: 'B', content: 'two' }
  ]
  const attachments = { '0123456789abcdef': 'AAAA' }
  result = cancelled
  expect(await files.exportEncrypted(win, 'A', projects, attachments, 'export12')).toBe(false)
  const path = join(dir, 'a.zrbx')
  result = saveAs(path)
  expect(await files.exportEncrypted(win, 'A', projects, attachments, 'export12')).toBe(true)
  expect(dialogOptions.at(-1)?.defaultPath).toBe('A.zrbx')
  result = open(path)
  expect(await files.pickEncryptedFile(win)).toBe('a.zrbx')
  expect(await files.importEncrypted('export12')).toEqual({ projects, attachments })
  // a successful import forgets the file
  expect(await files.importEncrypted('export12')).toBeNull()
})

test('encrypted import with nothing picked, or a cancelled pick, gives null', async () => {
  result = cancelled
  expect(await files.pickEncryptedFile(win)).toBeNull()
  expect(await files.importEncrypted('whatever')).toBeNull()
})

test('a picked file that disappeared is an error, and is forgotten', async () => {
  const path = join(dir, 'gone.zrbx')
  writeFileSync(path, '{}')
  result = open(path)
  await files.pickEncryptedFile(win)
  rmSync(path)
  await expect(files.importEncrypted('pw')).rejects.toThrow('File not found')
  expect(await files.importEncrypted('pw')).toBeNull()
})

test('a cancelled text import imports nothing and later trashes nothing', async () => {
  result = cancelled
  expect(await files.importTextFiles(win)).toEqual({ projects: [], count: 0 })
  await files.trashImportedFiles()
  expect(trashed).toEqual([])
})

test('only the files of the last import go to the trash, and only once', async () => {
  const a = join(dir, 'a.md')
  const b = join(dir, 'b.txt')
  writeFileSync(a, 'A')
  writeFileSync(b, 'B')
  result = open(a, b)
  expect((await files.importTextFiles(win)).count).toBe(2)
  await files.trashImportedFiles()
  await files.trashImportedFiles()
  expect(trashed).toEqual([a, b])
  expect(existsSync(a)).toBe(true)
})

test('a password CSV becomes one project of secret blocks, and the CSV may go to the trash', async () => {
  result = cancelled
  expect(await files.importPasswordCsv(win)).toEqual({ projects: [], count: 0 })
  const csv = join(dir, 'export.csv')
  writeFileSync(csv, 'name,url,username,password\nGitHub,https://github.com,me,pa55\n')
  result = open(csv)
  expect(await files.importPasswordCsv(win)).toEqual({
    projects: [
      {
        name: 'export',
        content: 'GitHub #доступи\nurl: https://github.com\nlogin: me\npassword: pa55\n'
      }
    ],
    count: 1
  })
  await files.trashImportedFiles()
  expect(trashed).toEqual([csv])

  await setLanguage('en')
  try {
    expect((await files.importPasswordCsv(win)).projects[0].content).toContain('GitHub #secrets')
  } finally {
    await setLanguage('uk')
  }
})

test('a CSV without login or password columns is refused', async () => {
  const csv = join(dir, 'table.csv')
  writeFileSync(csv, 'a,b\n1,2\n')
  result = open(csv)
  await expect(files.importPasswordCsv(win)).rejects.toThrow('логінами чи паролями')
})

test('a notes folder becomes projects; its files never go to the trash', async () => {
  result = cancelled
  expect(await files.importNotesFolder(win)).toEqual({ projects: [], count: 0 })
  mkdirSync(join(dir, 'Робота'))
  writeFileSync(join(dir, 'Inbox.md'), 'see [[План]]')
  writeFileSync(join(dir, 'Робота', 'План.md'), 'кроки')
  result = open(dir)
  expect(await files.importNotesFolder(win)).toEqual({
    projects: [
      { name: 'Inbox', content: 'see [[Робота › План]]' },
      { id: 'folder:Робота', name: 'Робота', content: '' },
      { name: 'План', parentId: 'folder:Робота', content: 'кроки' }
    ],
    count: 2
  })
  await files.trashImportedFiles()
  expect(trashed).toEqual([])
})

test('a folder with more notes than one import takes is refused', async () => {
  for (let i = 0; i <= 500; i++) writeFileSync(join(dir, `n${i}.md`), '')
  result = open(dir)
  await expect(files.importNotesFolder(win)).rejects.toThrow('500')
})

test('the backup folder comes from the dialog, or null when cancelled', async () => {
  result = open(dir)
  expect(await files.pickBackupDir(win)).toBe(dir)
  result = cancelled
  expect(await files.pickBackupDir(win)).toBeNull()
})
