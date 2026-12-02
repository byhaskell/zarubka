import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { app, type BrowserWindow, type IpcMainInvokeEvent, ipcMain } from 'electron'
import type { AppStatus, ProjectText, VaultData } from '../shared/types'
import {
  biometricEnabled,
  biometricSupported,
  disableBiometric,
  enableBiometric,
  unlockDek
} from './biometric'
import {
  clearCopiedRecoveryKey,
  copyRecoveryKey,
  exportEncrypted,
  exportMarkdown,
  importEncrypted,
  importTextFiles,
  pickBackupDir,
  pickEncryptedFile,
  saveRecoveryKeyFile,
  trashImportedFiles
} from './files'
import type { Session } from './session'
import { showTrayProjects } from './tray'
import { backupStatus, queueBackup } from './backup'
import { globalShortcutState, setGlobalShortcutEnabled } from './shortcut'
import { isAbsolutePath, isBoolean, isProjectTexts, isString, isVaultData } from './validate'

type Args = unknown[]

const none = (args: Args): boolean => args.length === 0
const strings =
  (count: number) =>
  (args: Args): boolean =>
    args.length === count && args.every(isString)

// the page index.ts loads; compared as a path so URL encoding differences don't matter
const RENDERER_INDEX = join(__dirname, '../renderer/index.html')

function isAppUrl(url: string): boolean {
  const devUrl = !app.isPackaged && process.env.ELECTRON_RENDERER_URL
  if (devUrl) return URL.canParse(url) && new URL(url).origin === new URL(devUrl).origin
  return url.startsWith('file://') && fileURLToPath(url) === RENDERER_INDEX
}

export function registerIpc(
  session: Session,
  vaultPath: string,
  window: () => BrowserWindow,
  onLocked: () => void,
  onVaultData: (data: VaultData) => void
): void {
  const trustedSender = (event: IpcMainInvokeEvent): boolean => {
    const frame = event.senderFrame
    return (
      event.sender === window().webContents &&
      frame === event.sender.mainFrame &&
      isAppUrl(frame.url)
    )
  }

  const handle = <A extends Args, R>(
    name: string,
    valid: (args: Args) => boolean,
    fn: (...args: A) => R
  ): void => {
    ipcMain.handle(`zarubka:${name}`, (event, ...args) => {
      if (!trustedSender(event)) throw new Error('Untrusted IPC sender')
      if (!valid(args)) throw new Error(`Invalid arguments for ${name}`)
      return fn(...(args as A))
    })
  }

  // backups may only go to a folder the user chose in a main-process dialog (or the vault had)
  const backupDirs = new Set<string>()
  const allowedBackupDir = (data: VaultData): boolean =>
    !data.settings.backupDir || backupDirs.has(data.settings.backupDir)
  const onUnlocked = <T extends VaultData | null>(data: T): T => {
    if (data?.settings.backupDir) backupDirs.add(data.settings.backupDir)
    return withTray(data)
  }

  handle('status', none, async (): Promise<AppStatus> => {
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
  // every unlock and save passes through here: refresh the tray and take the daily backup
  const withTray = <T extends VaultData | null>(data: T): T => {
    if (!data) return data
    onVaultData(data)
    showTrayProjects(data.projects)
    if (data.settings.backupDir) queueBackup(vaultPath, data.settings.backupDir, new Date())
    return data
  }

  handle('setup', strings(1), async (password: string) => {
    const result = await session.setup(password)
    onUnlocked(result.data)
    return result
  })
  handle('unlockWithPassword', strings(1), async (password: string) =>
    onUnlocked(await session.unlockWithPassword(password))
  )
  handle('recover', strings(2), async (key: string, password: string) => {
    const result = await session.recover(key, password)
    if (result) onUnlocked(result.data)
    return result
  })
  handle(
    'save',
    ([data]) => isVaultData(data) && allowedBackupDir(data),
    async (data: VaultData) => {
      await session.save(data)
      withTray(data)
    }
  )
  handle('unlockWithBiometric', none, async () => {
    const dek = await unlockDek()
    if (!Buffer.isBuffer(dek)) return dek
    const data = await session.unlockWithDek(dek)
    if (data) return onUnlocked(data)
    await disableBiometric()
    return 'stale'
  })
  handle(
    'setBiometric',
    ([enabled]) => isBoolean(enabled),
    (enabled: boolean) => (enabled ? enableBiometric(session.dek()) : disableBiometric())
  )
  handle('lock', none, async () => {
    await session.settle()
    session.lock()
    showTrayProjects(null)
    await clearCopiedRecoveryKey()
    onLocked()
  })
  handle('changePassword', strings(2), (oldPw: string, newPw: string) =>
    session.changePassword(oldPw, newPw)
  )
  handle('regenerateRecoveryKey', strings(1), (password: string) =>
    session.regenerateRecoveryKey(password)
  )
  handle('copyRecoveryKey', strings(1), (key: string) => copyRecoveryKey(key))
  handle('copySecret', strings(1), (value: string) => copyRecoveryKey(value))
  handle('pickBackupDir', none, async () => {
    const dir = await pickBackupDir(window())
    if (dir) backupDirs.add(dir)
    return dir
  })
  handle('backupStatus', none, () => backupStatus())
  handle(
    'backupNow',
    ([dir]) => isAbsolutePath(dir) && backupDirs.has(dir),
    async (dir: string) => {
      await queueBackup(vaultPath, dir, new Date())
      return backupStatus()
    }
  )
  handle('getGlobalShortcut', none, () => globalShortcutState())
  handle(
    'setGlobalShortcut',
    ([enabled]) => isBoolean(enabled),
    (enabled: boolean) => setGlobalShortcutEnabled(enabled)
  )
  handle('saveRecoveryKeyFile', strings(1), (key: string) => saveRecoveryKeyFile(window(), key))
  handle('importTextFiles', none, () => importTextFiles(window()))
  handle('trashImportedFiles', none, () => trashImportedFiles())
  handle('pickEncryptedFile', none, () => pickEncryptedFile(window()))
  handle('importEncrypted', strings(1), (password: string) => importEncrypted(password))
  handle('exportMarkdown', strings(2), (name: string, content: string) =>
    exportMarkdown(window(), name, content)
  )
  handle(
    'exportEncrypted',
    ([name, projects, password]) =>
      isString(name) && isProjectTexts(projects) && isString(password),
    (name: string, projects: ProjectText[], password: string) =>
      exportEncrypted(window(), name, projects, password)
  )
}
