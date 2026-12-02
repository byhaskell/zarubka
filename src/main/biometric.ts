import { app, safeStorage, systemPreferences } from 'electron'
import { existsSync } from 'fs'
import { readFile, rm, writeFile } from 'fs/promises'
import { join } from 'path'

const keyPath = (): string => join(app.getPath('userData'), 'biometric.key')

export async function biometricSupported(): Promise<boolean> {
  if (process.platform !== 'darwin') return false
  return systemPreferences.canPromptTouchID() && (await safeStorage.isAsyncEncryptionAvailable())
}

export function biometricEnabled(): boolean {
  return existsSync(keyPath())
}

export async function enableBiometric(dek: Buffer): Promise<void> {
  const sealed = await safeStorage.encryptStringAsync(dek.toString('hex'))
  await writeFile(keyPath(), sealed, { mode: 0o600 })
}

export async function disableBiometric(): Promise<void> {
  await rm(keyPath(), { force: true })
}

export async function unlockDek(): Promise<Buffer | 'cancelled' | 'stale'> {
  try {
    await systemPreferences.promptTouchID('відкрити нотатки')
  } catch {
    return 'cancelled'
  }
  try {
    const { result } = await safeStorage.decryptStringAsync(await readFile(keyPath()))
    return Buffer.from(result, 'hex')
  } catch {
    // keychain item no longer matches (e.g. app re-signed): user re-enables after password login
    await disableBiometric()
    return 'stale'
  }
}
