import { app, systemPreferences } from 'electron'
import { spawn } from 'node:child_process'
import { hkdfSync, randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile, rm } from 'node:fs/promises'
import { release } from 'node:os'
import { join } from 'node:path'
import { writePrivateFile } from './files'
import { decodeBase64, KEY_BYTES, open, type Sealed, seal } from './vault/crypto'
import { t } from './i18n'

const keyPath = (): string => join(app.getPath('userData'), 'biometric.key')

const helperPath = (): string =>
  app.isPackaged
    ? join(process.resourcesPath, 'touchid', 'zarubka-touchid')
    : join(app.getAppPath(), 'native', 'build', 'zarubka-touchid')

const helloPath = (): string =>
  app.isPackaged
    ? join(process.resourcesPath, 'hello', 'zarubka-hello.exe')
    : join(app.getAppPath(), 'native', 'build', 'zarubka-hello.exe')

const HELPER_CANCELLED = 3
// open waits for the user at the Touch ID prompt, seal does not
const OPEN_TIMEOUT_MS = 120_000
const SEAL_TIMEOUT_MS = 30_000
// the helper prints a ~300-byte JSON blob or the 32-byte key; anything more is not our helper
const MAX_HELPER_OUTPUT = 64 * 1024
const promptLimits = { timeoutMs: OPEN_TIMEOUT_MS, maxOutput: MAX_HELPER_OUTPUT }
const CHALLENGE_BYTES = 32
// the helper is built for macOS 13+ (Darwin 22)
const MIN_DARWIN = 22

/** Runs a helper without a shell; kills it on timeout or when it prints more than allowed. */
export function runHelper(
  command: string,
  args: string[],
  input: Buffer,
  limits: { timeoutMs: number; maxOutput: number }
): Promise<{ code: number | null; out: Buffer }> {
  return new Promise((resolve, reject) => {
    // nothing reads stderr: an open pipe there would block a chatty helper until the timeout
    const child = spawn(command, args, { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true })
    const chunks: Buffer[] = []
    let size = 0
    let settled = false
    // the first of close, error, timeout or overflow wins; whatever arrives later is ignored
    const settle = (finish: () => void): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      child.stdout.off('data', onData)
      child.stdout.destroy()
      finish()
      for (const c of chunks) c.fill(0)
      chunks.length = 0
    }
    const fail = (err: Error): void =>
      settle(() => {
        child.kill('SIGKILL')
        reject(err)
      })
    const onData = (chunk: Buffer): void => {
      size += chunk.length
      chunks.push(chunk)
      if (size > limits.maxOutput) fail(new Error('Touch ID helper printed too much'))
    }
    const timer = setTimeout(() => fail(new Error('Touch ID helper timed out')), limits.timeoutMs)
    child.stdout.on('data', onData)
    child.on('error', fail)
    child.on('close', (code) => settle(() => resolve({ code, out: Buffer.concat(chunks) })))
    // a helper that exits before reading stdin must not crash main with EPIPE
    child.stdin.on('error', () => {})
    child.stdin.end(input)
  })
}

export async function biometricSupported(): Promise<boolean> {
  if (process.platform === 'win32')
    return runHelper(helloPath(), ['available'], Buffer.alloc(0), {
      timeoutMs: SEAL_TIMEOUT_MS,
      maxOutput: MAX_HELPER_OUTPUT
    }).then(
      ({ code }) => code === 0,
      // a build without the helper
      () => false
    )
  return (
    process.platform === 'darwin' &&
    Number(release().split('.')[0]) >= MIN_DARWIN &&
    systemPreferences.canPromptTouchID()
  )
}

export function biometricEnabled(): boolean {
  return existsSync(keyPath())
}

/** Windows Hello signs the same challenge the same way every time; the signature is the secret. */
async function helloWrapKey(challenge: Buffer): Promise<{ code: number | null; key: Buffer }> {
  const { code, out } = await runHelper(helloPath(), ['sign'], challenge, promptLimits)
  const key = Buffer.from(hkdfSync('sha256', out, Buffer.alloc(0), 'zarubka-hello', KEY_BYTES))
  out.fill(0)
  return { code, key }
}

async function enableHello(dek: Buffer): Promise<void> {
  const created = await runHelper(helloPath(), ['create'], Buffer.alloc(0), promptLimits)
  if (created.code !== 0) throw new Error(t('main.touchId.helloFailed'))
  const challenge = randomBytes(CHALLENGE_BYTES)
  const { code, key } = await helloWrapKey(challenge)
  try {
    if (code !== 0) throw new Error(t('main.touchId.helloFailed'))
    const box = seal(key, dek)
    await writePrivateFile(
      keyPath(),
      JSON.stringify({ v: 1, challenge: challenge.toString('base64'), box })
    )
  } finally {
    key.fill(0)
  }
}

function parseHelloKey(text: string): { challenge: Buffer; box: Sealed } | null {
  try {
    const { challenge, box } = JSON.parse(text)
    const bytes = decodeBase64(challenge)
    return bytes && { challenge: bytes, box }
  } catch {
    return null
  }
}

async function unlockHello(): Promise<Buffer | 'cancelled' | 'stale'> {
  const stored = parseHelloKey(await readFile(keyPath(), 'utf8'))
  if (!stored) return staleKey()
  const { code, key } = await helloWrapKey(stored.challenge)
  try {
    if (code === HELPER_CANCELLED) return 'cancelled'
    if (code !== 0) return staleKey()
    return open(key, stored.box)
  } catch {
    // a new PIN or a reset Windows Hello signs differently: the box no longer opens
    return staleKey()
  } finally {
    key.fill(0)
  }
}

async function staleKey(): Promise<'stale'> {
  await disableBiometric()
  return 'stale'
}

export async function enableBiometric(dek: Buffer): Promise<void> {
  if (process.platform === 'win32') return enableHello(dek)
  const { code, out } = await runHelper(helperPath(), ['seal'], dek, {
    timeoutMs: SEAL_TIMEOUT_MS,
    maxOutput: MAX_HELPER_OUTPUT
  })
  try {
    if (code !== 0) throw new Error(t('main.touchId.sealFailed'))
    await writePrivateFile(keyPath(), out)
  } finally {
    out.fill(0)
  }
}

export async function disableBiometric(): Promise<void> {
  await rm(keyPath(), { force: true })
}

export async function unlockDek(): Promise<Buffer | 'cancelled' | 'stale'> {
  if (process.platform === 'win32') return unlockHello()
  const sealed = await readFile(keyPath())
  const { code, out } = await runHelper(helperPath(), ['open', t('main.touchId.reason')], sealed, {
    timeoutMs: OPEN_TIMEOUT_MS,
    maxOutput: MAX_HELPER_OUTPUT
  }).finally(() => sealed.fill(0))
  if (code === 0 && out.length === KEY_BYTES) return out
  out.fill(0)
  if (code === HELPER_CANCELLED) return 'cancelled'
  // fingerprints changed or the key is from the old safeStorage format: re-enable after password login
  return staleKey()
}
