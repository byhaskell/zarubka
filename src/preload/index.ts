import { contextBridge, ipcRenderer } from 'electron'
import type { ZarubkaApi } from '../shared/types'

const invoke =
  (name: string) =>
  (...args: unknown[]) =>
    ipcRenderer.invoke(`zarubka:${name}`, ...args)

const api: ZarubkaApi = {
  status: invoke('status'),
  setup: invoke('setup'),
  unlockWithPassword: invoke('unlockWithPassword'),
  unlockWithBiometric: invoke('unlockWithBiometric'),
  setBiometric: invoke('setBiometric'),
  recover: invoke('recover'),
  save: invoke('save'),
  lock: invoke('lock'),
  changePassword: invoke('changePassword'),
  regenerateRecoveryKey: invoke('regenerateRecoveryKey'),
  copyRecoveryKey: invoke('copyRecoveryKey'),
  copySecret: invoke('copySecret'),
  pickBackupDir: invoke('pickBackupDir'),
  backupStatus: invoke('backupStatus'),
  backupNow: invoke('backupNow'),
  getGlobalShortcut: invoke('getGlobalShortcut'),
  setGlobalShortcut: invoke('setGlobalShortcut'),
  getAutostart: invoke('getAutostart'),
  setAutostart: invoke('setAutostart'),
  getReminders: invoke('getReminders'),
  setReminders: invoke('setReminders'),
  getLanguage: invoke('getLanguage'),
  setLanguage: invoke('setLanguage'),
  saveRecoveryKeyFile: invoke('saveRecoveryKeyFile'),
  importTextFiles: invoke('importTextFiles'),
  importPasswordCsv: invoke('importPasswordCsv'),
  importNotesFolder: invoke('importNotesFolder'),
  trashImportedFiles: invoke('trashImportedFiles'),
  pickEncryptedFile: invoke('pickEncryptedFile'),
  importEncrypted: invoke('importEncrypted'),
  exportMarkdown: invoke('exportMarkdown'),
  exportEncrypted: invoke('exportEncrypted'),
  onLockRequest: (cb) => {
    ipcRenderer.on('zarubka:lock-request', (_event, reason) => cb(reason))
  },
  onSystemUnlock: (cb) => {
    ipcRenderer.on('zarubka:system-unlocked', () => cb())
  },
  onOpenProject: (cb) => {
    ipcRenderer.on('zarubka:open-project', (_event, id: string) => cb(id))
  },
  onOpenTasks: (cb) => {
    ipcRenderer.on('zarubka:open-tasks', () => cb())
  },
  onCapture: (cb) => {
    const listener = (_event: unknown, id: string, text: string): void => cb(id, text)
    ipcRenderer.on('zarubka:capture', listener)
    return () => ipcRenderer.removeListener('zarubka:capture', listener)
  }
}

contextBridge.exposeInMainWorld('zarubka', api)
