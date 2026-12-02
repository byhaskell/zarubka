import { type BrowserWindow, ipcMain } from 'electron'
import type { AppStatus, ProjectText, VaultData } from '../shared/types'
import {
  biometricEnabled,
  biometricSupported,
  disableBiometric,
  enableBiometric,
  unlockDek
} from './biometric'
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
import { showTrayProjects } from './tray'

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
        biometricSupported: await biometricSupported(),
        biometricEnabled: biometricEnabled()
      }
    } catch (err) {
      throw new Error(`${vaultPath}\n${(err as Error).message}`, { cause: err })
    }
  })
  const withTray = <T extends VaultData | null>(data: T): T => {
    if (data) showTrayProjects(data.projects)
    return data
  }

  handle('setup', async (password: string) => {
    const result = await session.setup(password)
    withTray(result.data)
    return result
  })
  handle('unlockWithPassword', async (password: string) =>
    withTray(await session.unlockWithPassword(password))
  )
  handle('recover', async (key: string, password: string) => {
    const result = await session.recover(key, password)
    if (result) withTray(result.data)
    return result
  })
  handle('save', async (data: VaultData) => {
    await session.save(data)
    withTray(data)
  })
  handle('unlockWithBiometric', async () => {
    const dek = await unlockDek()
    if (!Buffer.isBuffer(dek)) return dek
    const data = await session.unlockWithDek(dek)
    if (data) return withTray(data)
    await disableBiometric()
    return 'stale'
  })
  handle('setBiometric', (enabled: boolean) =>
    enabled ? enableBiometric(session.dek()) : disableBiometric()
  )
  handle('lock', async () => {
    await session.settle()
    session.lock()
    showTrayProjects(null)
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
