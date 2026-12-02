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
  saveRecoveryKeyFile: invoke('saveRecoveryKeyFile'),
  importTextFiles: invoke('importTextFiles'),
  trashImportedFiles: invoke('trashImportedFiles'),
  pickEncryptedFile: invoke('pickEncryptedFile'),
  importEncrypted: invoke('importEncrypted'),
  exportMarkdown: invoke('exportMarkdown'),
  exportEncrypted: invoke('exportEncrypted'),
  onLockRequest: (cb) => {
    ipcRenderer.on('zarubka:lock-request', () => cb())
  }
}

contextBridge.exposeInMainWorld('zarubka', api)
