import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

let userData: string
let appPath: string
let packaged: boolean
let canPromptTouchID: boolean
let osRelease: string

vi.mock('electron', () => ({
  app: {
    getPath: () => userData,
    getAppPath: () => appPath,
    get isPackaged() {
      return packaged
    }
  },
  systemPreferences: { canPromptTouchID: () => canPromptTouchID },
  clipboard: {},
  dialog: {},
  shell: {}
}))
vi.mock('node:os', async (importOriginal) => ({
  ...(await importOriginal<typeof import('node:os')>()),
  release: () => osRelease
}))

const biometric = await import('../../src/main/biometric')
const keyFile = (): string => join(userData, 'biometric.key')

/** A stand-in for the Swift helper: `body` sees the stdin bytes as `input`. */
function installHelper(dir: string, body: string): void {
  mkdirSync(dir, { recursive: true })
  const path = join(dir, 'zarubka-touchid')
  writeFileSync(
    path,
    `#!${process.execPath}
const chunks = []
process.stdin.on('data', (c) => chunks.push(c))
process.stdin.on('end', () => {
  const input = Buffer.concat(chunks)
  const [mode, reason] = process.argv.slice(2)
  ${body}
})
`
  )
  chmodSync(path, 0o755)
}
const devHelper = (body: string): void => installHelper(join(appPath, 'native', 'build'), body)

// seals by hex-encoding with a marker, opens by checking the prompt text and decoding
const ROUND_TRIP = `
if (mode === 'seal') process.stdout.write('sealed:' + input.toString('hex'))
else if (mode === 'open' && reason === 'відкрити нотатки') process.stdout.write(Buffer.from(input.toString().slice(7), 'hex'))
else process.exit(9)
`

const platform = process.platform
const setPlatform = (value: string): void => {
  Object.defineProperty(process, 'platform', { value })
}

beforeEach(() => {
  userData = mkdtempSync(join(tmpdir(), 'zarubka-bio-data-'))
  appPath = mkdtempSync(join(tmpdir(), 'zarubka-bio-app-'))
  packaged = false
  canPromptTouchID = true
  osRelease = '24.1.0'
})
afterEach(() => {
  setPlatform(platform)
  Reflect.deleteProperty(process, 'resourcesPath')
})

describe('support', () => {
  test('needs macOS 13 or later with Touch ID available', async () => {
    setPlatform('darwin')
    expect(await biometric.biometricSupported()).toBe(true)
    osRelease = '21.6.0'
    expect(await biometric.biometricSupported()).toBe(false)
    osRelease = '22.0.0'
    canPromptTouchID = false
    expect(await biometric.biometricSupported()).toBe(false)
  })

  test('is never offered outside macOS', async () => {
    setPlatform('win32')
    expect(await biometric.biometricSupported()).toBe(false)
  })
})

// the stand-in helper is a script with a shebang, which Windows cannot run
describe.skipIf(platform === 'win32')('with a helper', () => {
  test('enable stores the sealed key privately, and unlock gets the same key back', async () => {
    devHelper(ROUND_TRIP)
    const dek = Buffer.alloc(32, 9)
    expect(biometric.biometricEnabled()).toBe(false)
    await biometric.enableBiometric(dek)
    expect(biometric.biometricEnabled()).toBe(true)
    expect(readFileSync(keyFile(), 'utf8')).toBe(`sealed:${dek.toString('hex')}`)
    expect(statSync(keyFile()).mode & 0o777).toBe(0o600)
    expect(await biometric.unlockDek()).toEqual(dek)
  })

  test('the packaged app runs the helper from its resources', async () => {
    packaged = true
    const resources = mkdtempSync(join(tmpdir(), 'zarubka-bio-res-'))
    Object.defineProperty(process, 'resourcesPath', { value: resources, configurable: true })
    installHelper(join(resources, 'touchid'), ROUND_TRIP)
    await biometric.enableBiometric(Buffer.alloc(32, 1))
    expect(biometric.biometricEnabled()).toBe(true)
  })

  test('a failed seal stores nothing', async () => {
    devHelper('process.exit(1)')
    await expect(biometric.enableBiometric(Buffer.alloc(32, 9))).rejects.toThrow('Touch ID')
    expect(existsSync(keyFile())).toBe(false)
  })

  test('the Touch ID prompt and its errors follow the interface language', async () => {
    const { setLanguage } = await import('../../src/main/i18n')
    await setLanguage('en')
    try {
      devHelper(ROUND_TRIP.replace('відкрити нотатки', 'open your notes'))
      const dek = Buffer.alloc(32, 7)
      await biometric.enableBiometric(dek)
      expect(await biometric.unlockDek()).toEqual(dek)
      devHelper('process.exit(1)')
      await expect(biometric.enableBiometric(dek)).rejects.toThrow(
        'Touch ID: the Secure Enclave key was not created'
      )
    } finally {
      await setLanguage('uk')
    }
  })

  test('a cancelled prompt keeps Touch ID on', async () => {
    devHelper(ROUND_TRIP)
    await biometric.enableBiometric(Buffer.alloc(32, 9))
    devHelper('process.exit(3)')
    expect(await biometric.unlockDek()).toBe('cancelled')
    expect(biometric.biometricEnabled()).toBe(true)
  })

  test('a key the helper cannot open any more switches Touch ID off', async () => {
    writeFileSync(keyFile(), 'old safeStorage blob')
    devHelper('process.exit(2)')
    expect(await biometric.unlockDek()).toBe('stale')
    expect(biometric.biometricEnabled()).toBe(false)
  })

  test('output of the wrong length is not taken as a key', async () => {
    writeFileSync(keyFile(), 'sealed')
    devHelper("process.stdout.write('short')")
    expect(await biometric.unlockDek()).toBe('stale')
    expect(existsSync(keyFile())).toBe(false)
  })
})

test('disable removes the key and is safe to repeat', async () => {
  writeFileSync(keyFile(), 'sealed')
  await biometric.disableBiometric()
  expect(biometric.biometricEnabled()).toBe(false)
  await expect(biometric.disableBiometric()).resolves.toBeUndefined()
})
