import { app, systemPreferences } from 'electron'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFile, rm, writeFile } from 'node:fs/promises'
import { release } from 'node:os'
import { join } from 'node:path'

const keyPath = (): string => join(app.getPath('userData'), 'biometric.key')

const helperPath = (): string =>
  app.isPackaged
    ? join(process.resourcesPath, 'touchid', 'zarubka-touchid')
    : join(app.getAppPath(), 'native', 'build', 'zarubka-touchid')

const HELPER_CANCELLED = 3
// the helper is built for macOS 13+ (Darwin 22)
const MIN_DARWIN = 22

function runHelper(args: string[], input: Buffer): Promise<{ code: number | null; out: Buffer }> {
  return new Promise((resolve, reject) => {
    const child = spawn(helperPath(), args)
    const out: Buffer[] = []
    child.stdout.on('data', (chunk: Buffer) => out.push(chunk))
    child.on('error', reject)
    child.on('close', (code) => resolve({ code, out: Buffer.concat(out) }))
    child.stdin.end(input)
  })
}

export async function biometricSupported(): Promise<boolean> {
  return (
    process.platform === 'darwin' &&
    Number(release().split('.')[0]) >= MIN_DARWIN &&
    systemPreferences.canPromptTouchID()
  )
}

export function biometricEnabled(): boolean {
  return existsSync(keyPath())
}

export async function enableBiometric(dek: Buffer): Promise<void> {
  const { code, out } = await runHelper(['seal'], dek)
  if (code !== 0) throw new Error('Touch ID: ключ у Secure Enclave не створився')
  await writeFile(keyPath(), out, { mode: 0o600 })
}

export async function disableBiometric(): Promise<void> {
  await rm(keyPath(), { force: true })
}

export async function unlockDek(): Promise<Buffer | 'cancelled' | 'stale'> {
  const { code, out } = await runHelper(['open', 'відкрити нотатки'], await readFile(keyPath()))
  if (code === 0) return out
  if (code === HELPER_CANCELLED) return 'cancelled'
  // fingerprints changed or the key is from the old safeStorage format: re-enable after password login
  await disableBiometric()
  return 'stale'
}
