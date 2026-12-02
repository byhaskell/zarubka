import { ipcMain } from 'electron'
import type { AppStatus, VaultData } from '../shared/types'
import type { Session } from './session'

export function registerIpc(session: Session, onLocked: () => void): void {
  const handle = <A extends unknown[], R>(name: string, fn: (...args: A) => R): void => {
    ipcMain.handle(`zarubka:${name}`, (_event, ...args) => fn(...(args as A)))
  }

  handle('status', async (): Promise<AppStatus> => ({
    vault: await session.status(),
    platform: process.platform,
    biometricSupported: false,
    biometricEnabled: false
  }))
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
}
