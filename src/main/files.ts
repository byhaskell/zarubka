import { type BrowserWindow, ClipboardItem, clipboard, dialog, shell } from 'electron'
import { chmod, readFile, stat, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { Attachments, ProjectText } from '../shared/types'
import { decodeText, textFileToProject } from './textImport'
import { isExportData } from './validate'
import { createExportContainer, dekFromPassword, readData } from './vault/container'
import { MAX_VAULT_BYTES, readContainer, writeContainer } from './vault/file'
import { currentLanguage, t } from './i18n'
import { csvToProject } from './csvImport'
import { folderToProjects, notesInFolder } from './folderImport'
import { SECRET_TAG, SECRET_TAG_EN } from '../shared/secrets'

const CLIPBOARD_CLEAR_MS = 60_000
// text files of notes are a few MB; anything far bigger is not ours and only eats memory
const MAX_IMPORT_BYTES = 64 * 1024 * 1024
const MAX_TEXT_FILES = 500
const MAX_TEXT_FILE_BYTES = 16 * 1024 * 1024
const MB = 1024 * 1024

/** Writes a file only the user can read; chmod too, since `mode` is ignored for an existing file. */
export async function writePrivateFile(path: string, data: string | Buffer): Promise<void> {
  await writeFile(path, data, { mode: 0o600 })
  await chmod(path, 0o600)
}

const RAW = (format: string): string => `electron application/osclipboard;format="${format}"`
// clipboard history managers skip entries carrying these: macOS, Windows, KDE Klipper
const CONCEALED = {
  [RAW('org.nspasteboard.ConcealedType')]: '',
  [RAW('ExcludeClipboardContentFromMonitorProcessing')]: '',
  [RAW('x-kde-passwordManagerHint')]: 'secret'
}

let copiedKey: string | null = null
let clearTimer: NodeJS.Timeout | undefined

export async function copyRecoveryKey(key: string): Promise<void> {
  await clipboard.write([new ClipboardItem({ 'text/plain': key, ...CONCEALED })])
  copiedKey = key
  // restart the countdown, or an older copy's timer would clear this one early
  clearTimeout(clearTimer)
  clearTimer = setTimeout(clearCopiedRecoveryKey, CLIPBOARD_CLEAR_MS)
}

/** Clears the clipboard only if it still holds the secret we put there. */
export async function clearCopiedRecoveryKey(): Promise<void> {
  clearTimeout(clearTimer)
  if (!copiedKey) return
  try {
    if ((await clipboard.readText()) === copiedKey) clipboard.clear()
  } catch {
    // cannot tell whose text it is: losing the user's clipboard beats leaving the secret there
    clipboard.clear()
  } finally {
    copiedKey = null
  }
}

export const hasCopiedRecoveryKey = (): boolean => copiedKey !== null

export async function saveRecoveryKeyFile(win: BrowserWindow, key: string): Promise<void> {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: t('main.dialog.saveRecoveryKey'),
    defaultPath: 'zarubka-recovery-key.txt'
  })
  if (canceled || !filePath) return
  await writePrivateFile(filePath, `${t('main.dialog.recoveryKeyFile')}\n\n${key}\n`)
}

// paths come only from dialogs shown by main, never from the renderer
let importedTextFiles: string[] = []
let pickedEncryptedFile: string | null = null

const safeFileName = (name: string): string =>
  name.replace(/[\\/:*?"<>|]/g, '-').trim() || 'zarubka'

/** Checks every size before reading anything, then reads one file at a time. */
async function readTextFiles(paths: string[]): Promise<string[]> {
  if (paths.length > MAX_TEXT_FILES)
    throw new Error(t('main.error.tooManyFiles', { max: MAX_TEXT_FILES }))
  const sizes = await Promise.all(paths.map(async (p) => (await stat(p)).size))
  const tooBig = paths.find((_, i) => sizes[i] > MAX_TEXT_FILE_BYTES)
  if (tooBig)
    throw new Error(
      t('main.error.fileTooBig', { name: basename(tooBig), mb: MAX_TEXT_FILE_BYTES / MB })
    )
  if (sizes.reduce((a, b) => a + b, 0) > MAX_IMPORT_BYTES)
    throw new Error(t('main.error.filesTooBig', { mb: MAX_IMPORT_BYTES / MB }))
  const texts: string[] = []
  for (const p of paths) texts.push(decodeText(await readFile(p)))
  return texts
}

export async function importTextFiles(
  win: BrowserWindow
): Promise<{ projects: ProjectText[]; count: number }> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: t('main.dialog.importNotes'),
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: t('main.dialog.textNotes'), extensions: ['md', 'txt', 'markdown'] }]
  })
  if (canceled) return { projects: [], count: 0 }
  const texts = await readTextFiles(filePaths)
  importedTextFiles = filePaths
  return {
    projects: filePaths.map((p, i) => textFileToProject(basename(p), texts[i])),
    count: filePaths.length
  }
}

/** An export of Bitwarden, 1Password or KeePass; the file may go to the trash afterwards. */
export async function importPasswordCsv(
  win: BrowserWindow
): Promise<{ projects: ProjectText[]; count: number }> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: t('main.dialog.importPasswords'),
    properties: ['openFile'],
    filters: [{ name: 'CSV', extensions: ['csv'] }]
  })
  if (canceled) return { projects: [], count: 0 }
  const [path] = filePaths
  const [text] = await readTextFiles([path])
  const tag = currentLanguage() === 'en' ? SECRET_TAG_EN : SECRET_TAG
  const project = csvToProject(basename(path), text, tag)
  if (!project) throw new Error(t('main.error.notPasswordCsv'))
  importedTextFiles = [path]
  return { projects: [project], count: 1 }
}

/** An Obsidian vault or any folder of notes; the folder itself is never trashed. */
export async function importNotesFolder(
  win: BrowserWindow
): Promise<{ projects: ProjectText[]; count: number }> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: t('main.dialog.importFolder'),
    properties: ['openDirectory']
  })
  if (canceled) return { projects: [], count: 0 }
  const [dir] = filePaths
  const files = await notesInFolder(dir, MAX_TEXT_FILES)
  const texts = await readTextFiles(files.map((parts) => join(dir, ...parts)))
  importedTextFiles = []
  return {
    projects: folderToProjects(
      files.map((parts, i) => ({
        parts,
        content: textFileToProject(parts.at(-1) as string, texts[i]).content
      }))
    ),
    count: files.length
  }
}

export async function trashImportedFiles(): Promise<void> {
  for (const path of importedTextFiles) await shell.trashItem(path)
  importedTextFiles = []
}

export async function pickEncryptedFile(win: BrowserWindow): Promise<string | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: t('main.dialog.importEncrypted'),
    properties: ['openFile'],
    filters: [{ name: 'Zarubka', extensions: ['zrbx', 'zrb'] }]
  })
  pickedEncryptedFile = canceled ? null : filePaths[0]
  return pickedEncryptedFile && basename(pickedEncryptedFile)
}

/** null = wrong password; the picked file stays for another try, any other failure forgets it. */
export async function importEncrypted(
  password: string
): Promise<{ projects: ProjectText[]; attachments: Attachments } | null> {
  if (!pickedEncryptedFile) return null
  const path = pickedEncryptedFile
  let dek: Buffer | null = null
  try {
    // a backup with screenshots may be as large as the vault it came from
    const container = await readContainer(path, MAX_VAULT_BYTES)
    if (!container) throw new Error(`File not found: ${path}`)
    dek = await dekFromPassword(container, password)
    if (!dek) return null
    const data = readData(container, dek)
    if (!isExportData(data)) throw new Error('Not a Zarubka export')
    pickedEncryptedFile = null
    return {
      projects: data.projects.map(({ id, parentId, name, content }) => ({
        id,
        parentId,
        name,
        content
      })),
      attachments: data.attachments ?? {}
    }
  } catch (err) {
    pickedEncryptedFile = null
    throw err
  } finally {
    dek?.fill(0)
  }
}

export async function exportMarkdown(
  win: BrowserWindow,
  name: string,
  content: string
): Promise<boolean> {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: t('main.dialog.exportMarkdown'),
    defaultPath: `${safeFileName(name)}.md`
  })
  if (canceled || !filePath) return false
  await writePrivateFile(filePath, content)
  return true
}

export async function exportEncrypted(
  win: BrowserWindow,
  name: string,
  projects: ProjectText[],
  attachments: Attachments,
  password: string
): Promise<boolean> {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: t('main.dialog.exportEncrypted'),
    defaultPath: `${safeFileName(name)}.zrbx`
  })
  if (canceled || !filePath) return false
  await writeContainer(filePath, await createExportContainer(password, { projects, attachments }))
  return true
}

export async function pickBackupDir(win: BrowserWindow): Promise<string | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: t('main.dialog.backupFolder'),
    properties: ['openDirectory', 'createDirectory']
  })
  return canceled ? null : filePaths[0]
}
