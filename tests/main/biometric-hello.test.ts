import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

let userData: string
let appPath: string
let packaged: boolean

vi.mock('electron', () => ({
  app: {
    getPath: () => userData,
    getAppPath: () => appPath,
    get isPackaged() {
      return packaged
    }
  },
  systemPreferences: { canPromptTouchID: () => false },
  clipboard: {},
  dialog: {},
  shell: {}
}))

const biometric = await import('../../src/main/biometric')
const keyFile = (): string => join(userData, 'biometric.key')

/**
 * A stand-in for zarubka-hello.exe. Its "TPM key" is a file next to it: `create` replaces it,
 * `sign` hashes the challenge with it, so the same key and challenge always give the same secret.
 * A `mode` file next to it, like `sign:cancel`, makes one command cancel or fail on purpose.
 */
function installHelper(dir: string): void {
  mkdirSync(dir, { recursive: true })
  const path = join(dir, 'zarubka-hello.exe')
  writeFileSync(
    path,
    `#!${process.execPath}
const { createHash, randomBytes } = require('node:crypto')
const { existsSync, readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const keyPath = join(__dirname, 'tpm-key')
const modePath = join(__dirname, 'mode')
const mode = existsSync(modePath) ? readFileSync(modePath, 'utf8') : ''
const chunks = []
process.stdin.on('data', (c) => chunks.push(c))
process.stdin.on('end', () => {
  const command = process.argv[2]
  if (mode === command + ':cancel') process.exit(3)
  if (mode === command + ':fail') process.exit(1)
  if (command === 'available') process.exit(0)
  if (command === 'create') {
    writeFileSync(keyPath, randomBytes(32))
    process.exit(0)
  }
  if (command === 'sign') {
    if (!existsSync(keyPath)) process.exit(4)
    const challenge = Buffer.concat(chunks)
    if (challenge.length !== 32) process.exit(1)
    process.stdout.write(createHash('sha256').update(readFileSync(keyPath)).update(challenge).digest())
    process.exit(0)
  }
  process.exit(9)
})
`
  )
  chmodSync(path, 0o755)
}
const devDir = (): string => join(appPath, 'native', 'build')
const setMode = (mode: string): void => writeFileSync(join(devDir(), 'mode'), mode)

const platform = process.platform
const setPlatform = (value: string): void => {
  Object.defineProperty(process, 'platform', { value })
}

beforeEach(() => {
  userData = mkdtempSync(join(tmpdir(), 'zarubka-hello-data-'))
  appPath = mkdtempSync(join(tmpdir(), 'zarubka-hello-app-'))
  packaged = false
  setPlatform('win32')
})
afterEach(() => {
  setPlatform(platform)
  Reflect.deleteProperty(process, 'resourcesPath')
})

test('without the helper Windows Hello is not offered', async () => {
  expect(await biometric.biometricSupported()).toBe(false)
})

// the stand-in helper is a script with a shebang, which Windows cannot run
describe.skipIf(platform === 'win32')('with the Windows Hello helper', () => {
  beforeEach(() => installHelper(devDir()))

  test('is offered when the helper says Windows Hello can be used', async () => {
    expect(await biometric.biometricSupported()).toBe(true)
    setMode('available:fail')
    expect(await biometric.biometricSupported()).toBe(false)
  })

  test('enable wraps the vault key with a secret only Windows Hello gives, and unlock unwraps it', async () => {
    const dek = Buffer.alloc(32, 9)
    await biometric.enableBiometric(dek)
    expect(biometric.biometricEnabled()).toBe(true)
    const stored = JSON.parse(readFileSync(keyFile(), 'utf8'))
    expect(stored.v).toBe(1)
    expect(Buffer.from(stored.challenge, 'base64')).toHaveLength(32)
    expect(Object.keys(stored.box).sort()).toEqual(['ct', 'iv', 'tag'])
    expect(readFileSync(keyFile()).includes(dek.toString('hex'))).toBe(false)
    expect(await biometric.unlockDek()).toEqual(dek)
  })

  test('the packaged app runs the helper from its resources', async () => {
    packaged = true
    const resources = mkdtempSync(join(tmpdir(), 'zarubka-hello-res-'))
    Object.defineProperty(process, 'resourcesPath', { value: resources, configurable: true })
    installHelper(join(resources, 'hello'))
    await biometric.enableBiometric(Buffer.alloc(32, 1))
    expect(await biometric.unlockDek()).toEqual(Buffer.alloc(32, 1))
  })

  test('a cancelled or failed Windows Hello prompt while enabling stores nothing', async () => {
    setMode('create:cancel')
    await expect(biometric.enableBiometric(Buffer.alloc(32, 9))).rejects.toThrow('Windows Hello')
    setMode('sign:fail')
    await expect(biometric.enableBiometric(Buffer.alloc(32, 9))).rejects.toThrow('Windows Hello')
    expect(existsSync(keyFile())).toBe(false)
  })

  test('the enable error follows the interface language', async () => {
    const { setLanguage } = await import('../../src/main/i18n')
    await setLanguage('en')
    try {
      setMode('create:fail')
      await expect(biometric.enableBiometric(Buffer.alloc(32, 9))).rejects.toThrow(
        'Windows Hello: the key was not created'
      )
    } finally {
      await setLanguage('uk')
    }
  })

  test('a cancelled prompt at unlock keeps Windows Hello on', async () => {
    await biometric.enableBiometric(Buffer.alloc(32, 9))
    setMode('sign:cancel')
    expect(await biometric.unlockDek()).toBe('cancelled')
    expect(biometric.biometricEnabled()).toBe(true)
  })

  test('a replaced or missing Windows Hello key switches it off', async () => {
    await biometric.enableBiometric(Buffer.alloc(32, 9))
    // a new PIN or a reset Windows Hello gives a new key: the old wrap no longer opens
    writeFileSync(join(devDir(), 'tpm-key'), Buffer.alloc(32, 1))
    expect(await biometric.unlockDek()).toBe('stale')
    expect(biometric.biometricEnabled()).toBe(false)

    await biometric.enableBiometric(Buffer.alloc(32, 9))
    rmSync(join(devDir(), 'tpm-key'))
    expect(await biometric.unlockDek()).toBe('stale')
    expect(biometric.biometricEnabled()).toBe(false)
  })

  test('a damaged key file switches Windows Hello off', async () => {
    for (const damaged of [
      'not json',
      '{"v":1,"challenge":5}',
      '{"v":1,"challenge":"AAAA","box":{}}'
    ]) {
      writeFileSync(keyFile(), damaged)
      expect(await biometric.unlockDek()).toBe('stale')
      expect(existsSync(keyFile())).toBe(false)
    }
  })
})
