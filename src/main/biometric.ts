import { app, safeStorage, systemPreferences } from 'electron'
import { existsSync } from 'fs'
import { readFile, rm, writeFile } from 'fs/promises'
import { join } from 'path'

const keyPath = (): string => join(app.getPath('userData'), 'biometric.key')

// no safeStorage here: Keychain access after a re-sign prompts and would block every start-up
export async function biometricSupported(): Promise<boolean> {
  return process.platform === 'darwin' && systemPreferences.canPromptTouchID()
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
