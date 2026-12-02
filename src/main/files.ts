import { type BrowserWindow, clipboard, dialog } from 'electron'
import { writeFile } from 'fs/promises'

const CLIPBOARD_CLEAR_MS = 60_000

export async function copyRecoveryKey(key: string): Promise<void> {
  await clipboard.writeText(key)
  setTimeout(async () => {
    if ((await clipboard.readText()) === key) clipboard.clear()
  }, CLIPBOARD_CLEAR_MS)
}

export async function saveRecoveryKeyFile(win: BrowserWindow, key: string): Promise<void> {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Зберегти ключ відновлення',
    defaultPath: 'zarubka-recovery-key.txt'
  })
  if (canceled || !filePath) return
  await writeFile(filePath, `Zarubka: ключ відновлення\n\n${key}\n`, { mode: 0o600 })
}
