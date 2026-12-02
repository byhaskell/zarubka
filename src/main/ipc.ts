import { type BrowserWindow, ipcMain } from 'electron'
import type { AppStatus, ProjectText, VaultData } from '../shared/types'
import {
  copyRecoveryKey,
  exportEncrypted,
  exportMarkdown,
  importEncrypted,
  importTextFiles,
  pickEncryptedFile,
  saveRecoveryKeyFile,
  trashImportedFiles
} from './files'
import type { Session } from './session'

export function registerIpc(
  session: Session,
  vaultPath: string,
  window: () => BrowserWindow,
  onLocked: () => void
): void {
  const handle = <A extends unknown[], R>(name: string, fn: (...args: A) => R): void => {
    ipcMain.handle(`zarubka:${name}`, (_event, ...args) => fn(...(args as A)))
  }

  handle('status', async (): Promise<AppStatus> => {
    try {
      return {
        vault: await session.status(),
        platform: process.platform,
        biometricSupported: false,
        biometricEnabled: false
      }
    } catch (err) {
      throw new Error(`${vaultPath}\n${(err as Error).message}`, { cause: err })
    }
  })
  handle('setup', (password: string) => session.setup(password))
  handle('unlockWithPassword', (password: string) => session.unlockWithPassword(password))
  handle('recover', (key: string, password: string) => session.recover(key, password))
  handle('save', (data: VaultData) => session.save(data))
  handle('lock', () => {
    session.lock()
    onLocked()
  })
  handle('changePassword', (oldPw: string, newPw: string) => session.changePassword(oldPw, newPw))
  handle('regenerateRecoveryKey', (password: string) => session.regenerateRecoveryKey(password))
  handle('copyRecoveryKey', (key: string) => copyRecoveryKey(key))
  handle('saveRecoveryKeyFile', (key: string) => saveRecoveryKeyFile(window(), key))
  handle('importTextFiles', () => importTextFiles(window()))
  handle('trashImportedFiles', () => trashImportedFiles())
  handle('pickEncryptedFile', () => pickEncryptedFile(window()))
  handle('importEncrypted', (password: string) => importEncrypted(password))
  handle('exportMarkdown', (name: string, content: string) =>
    exportMarkdown(window(), name, content)
  )
  handle('exportEncrypted', (name: string, projects: ProjectText[], password: string) =>
    exportEncrypted(window(), name, projects, password)
  )
}
