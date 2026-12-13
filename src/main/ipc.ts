import { type BrowserWindow, type IpcMainInvokeEvent, ipcMain } from 'electron'
import type { AppStatus, Attachments, ProjectText, VaultData } from '../shared/types'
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
  importNotesFolder,
  importPasswordCsv,
  importTextFiles,
  pickBackupDir,
  pickEncryptedFile,
  saveRecoveryKeyFile,
  trashImportedFiles
} from './files'
import type { Session } from './session'
import { refreshTray, showTrayProjects } from './tray'
import { refreshAppMenu } from './menu'
import { backupStatus, queueBackup } from './backup'
import { globalShortcutState, setGlobalShortcutEnabled } from './shortcut'
import { autostartEnabled, setAutostart } from './autostart'
import { remindersEnabled, setReminders } from './reminders'
import { currentLanguage, setLanguage } from './i18n'
import { isAppUrl } from './pages'
import { isLanguage, type Language } from '../shared/i18n'
import {
  isAbsolutePath,
  fitsInVault,
  isAttachments,
  isBoolean,
  isProjectTexts,
  isStringUpTo,
  isVaultData,
  MAX_CONTENT_CHARS,
  MAX_NAME_CHARS,
  MAX_PASSWORD_CHARS,
  MAX_RECOVERY_KEY_CHARS,
  MAX_SECRET_CHARS
} from './validate'

type Args = unknown[]

const none = (args: Args): boolean => args.length === 0
/** Exactly one string per limit, each no longer than its limit. */
const strings =
  (...limits: number[]) =>
  (args: Args): boolean =>
    args.length === limits.length && limits.every((max, i) => isStringUpTo(max)(args[i]))
const PW = MAX_PASSWORD_CHARS
const RK = MAX_RECOVERY_KEY_CHARS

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

  handle('setup', strings(PW), async (password: string) => {
    const result = await session.setup(password)
    onUnlocked(result.data)
    return result
  })
  handle('unlockWithPassword', strings(PW), async (password: string) =>
    onUnlocked(await session.unlockWithPassword(password))
  )
  handle('recover', strings(RK, PW), async (key: string, password: string) => {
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
  handle('changePassword', strings(PW, PW), (oldPw: string, newPw: string) =>
    session.changePassword(oldPw, newPw)
  )
  handle('regenerateRecoveryKey', strings(PW), (password: string) =>
    session.regenerateRecoveryKey(password)
  )
  handle('copyRecoveryKey', strings(RK), (key: string) => copyRecoveryKey(key))
  handle('copySecret', strings(MAX_SECRET_CHARS), (value: string) => copyRecoveryKey(value))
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
  handle('getAutostart', none, () => autostartEnabled())
  handle(
    'setAutostart',
    ([enabled]) => isBoolean(enabled),
    (enabled: boolean) => setAutostart(enabled)
  )
  handle('getReminders', none, () => remindersEnabled())
  handle(
    'setReminders',
    ([enabled]) => isBoolean(enabled),
    (enabled: boolean) => setReminders(enabled)
  )
  handle('getLanguage', none, () => currentLanguage())
  handle(
    'setLanguage',
    (args) => args.length === 1 && isLanguage(args[0]),
    async (lang: Language) => {
      await setLanguage(lang)
      refreshTray()
      refreshAppMenu()
    }
  )
  handle('saveRecoveryKeyFile', strings(RK), (key: string) => saveRecoveryKeyFile(window(), key))
  handle('importTextFiles', none, () => importTextFiles(window()))
  handle('importPasswordCsv', none, () => importPasswordCsv(window()))
  handle('importNotesFolder', none, () => importNotesFolder(window()))
  handle('trashImportedFiles', none, () => trashImportedFiles())
  handle('pickEncryptedFile', none, () => pickEncryptedFile(window()))
  handle('importEncrypted', strings(PW), (password: string) => importEncrypted(password))
  handle(
    'exportMarkdown',
    strings(MAX_NAME_CHARS, MAX_CONTENT_CHARS),
    (name: string, content: string) => exportMarkdown(window(), name, content)
  )
  handle(
    'exportEncrypted',
    ([name, projects, attachments, password]) =>
      isStringUpTo(MAX_NAME_CHARS)(name) &&
      isProjectTexts(projects) &&
      isAttachments(attachments) &&
      fitsInVault({ projects, attachments }) &&
      isStringUpTo(PW)(password),
    (name: string, projects: ProjectText[], attachments: Attachments, password: string) =>
      exportEncrypted(window(), name, projects, attachments, password)
  )
}
