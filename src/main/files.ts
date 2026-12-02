import { type BrowserWindow, clipboard, dialog, shell } from 'electron'
import { readFile, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'
import type { ProjectText } from '../shared/types'
import { decodeText, textFileToProject } from './textImport'
import { createExportContainer, dekFromPassword, readData } from './vault/container'
import { readContainer, writeContainer } from './vault/file'

const CLIPBOARD_CLEAR_MS = 60_000
// an export of every project is a few MB; anything far bigger is not ours and only eats memory
const MAX_IMPORT_BYTES = 64 * 1024 * 1024

let copiedKey: string | null = null
let clearTimer: NodeJS.Timeout | undefined

export async function copyRecoveryKey(key: string): Promise<void> {
  await clipboard.writeText(key)
  copiedKey = key
  // restart the countdown, or an older copy's timer would clear this one early
  clearTimeout(clearTimer)
  clearTimer = setTimeout(clearCopiedRecoveryKey, CLIPBOARD_CLEAR_MS)
}

/** Clears the clipboard only if it still holds the recovery key we put there. */
export async function clearCopiedRecoveryKey(): Promise<void> {
  clearTimeout(clearTimer)
  if (copiedKey && (await clipboard.readText()) === copiedKey) clipboard.clear()
  copiedKey = null
}

export const hasCopiedRecoveryKey = (): boolean => copiedKey !== null

export async function saveRecoveryKeyFile(win: BrowserWindow, key: string): Promise<void> {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Зберегти ключ відновлення',
    defaultPath: 'zarubka-recovery-key.txt'
  })
  if (canceled || !filePath) return
  await writeFile(filePath, `Zarubka: ключ відновлення\n\n${key}\n`, { mode: 0o600 })
}

// paths come only from dialogs shown by main, never from the renderer
let importedTextFiles: string[] = []
let pickedEncryptedFile: string | null = null

const safeFileName = (name: string): string =>
  name.replace(/[\\/:*?"<>|]/g, '-').trim() || 'zarubka'

export async function importTextFiles(
  win: BrowserWindow
): Promise<{ projects: ProjectText[]; count: number }> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: 'Імпорт нотаток',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Текстові нотатки', extensions: ['md', 'txt', 'markdown'] }]
  })
  if (canceled) return { projects: [], count: 0 }
  const projects = await Promise.all(
    filePaths.map(async (p) => textFileToProject(basename(p), decodeText(await readFile(p))))
  )
  importedTextFiles = filePaths
  return { projects, count: filePaths.length }
}

export async function trashImportedFiles(): Promise<void> {
  for (const path of importedTextFiles) await shell.trashItem(path)
  importedTextFiles = []
}

export async function pickEncryptedFile(win: BrowserWindow): Promise<string | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: 'Імпорт зашифрованого файлу',
    properties: ['openFile'],
    filters: [{ name: 'Zarubka', extensions: ['zrbx', 'zrb'] }]
  })
  pickedEncryptedFile = canceled ? null : filePaths[0]
  return pickedEncryptedFile && basename(pickedEncryptedFile)
}

export async function importEncrypted(password: string): Promise<ProjectText[] | null> {
  if (!pickedEncryptedFile) return null
  const container = await readContainer(pickedEncryptedFile, MAX_IMPORT_BYTES)
  if (!container) return null
  const dek = await dekFromPassword(container, password)
  if (!dek) return null
  const { projects } = readData<{ projects: ProjectText[] }>(container, dek)
  pickedEncryptedFile = null
  return projects.map(({ id, parentId, name, content }) => ({ id, parentId, name, content }))
}

export async function exportMarkdown(
  win: BrowserWindow,
  name: string,
  content: string
): Promise<boolean> {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Експорт у Markdown',
    defaultPath: `${safeFileName(name)}.md`
  })
  if (canceled || !filePath) return false
  await writeFile(filePath, content, 'utf8')
  return true
}

export async function exportEncrypted(
  win: BrowserWindow,
  name: string,
  projects: ProjectText[],
  password: string
): Promise<boolean> {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Експорт у зашифрований файл',
    defaultPath: `${safeFileName(name)}.zrbx`
  })
  if (canceled || !filePath) return false
  await writeContainer(filePath, await createExportContainer(password, { projects }))
  return true
}

export async function pickBackupDir(win: BrowserWindow): Promise<string | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: 'Тека для автобекапу',
    properties: ['openDirectory', 'createDirectory']
  })
  return canceled ? null : filePaths[0]
}
