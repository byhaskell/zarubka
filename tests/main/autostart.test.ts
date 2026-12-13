import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

let config: string
let loginItem: { openAtLogin: boolean; wasOpenedAtLogin: boolean; args: string[] }
const setLoginItemSettings = vi.fn((s: { openAtLogin: boolean; args: string[] }) => {
  loginItem = { ...loginItem, openAtLogin: s.openAtLogin, args: s.args }
})

vi.mock('electron', () => ({
  app: {
    getPath: () => config,
    getLoginItemSettings: (options: { args: string[] }) => ({
      // Windows only reports the entry registered with the same arguments
      openAtLogin: loginItem.openAtLogin && options.args.join() === loginItem.args.join(),
      wasOpenedAtLogin: loginItem.wasOpenedAtLogin
    }),
    setLoginItemSettings
  }
}))

const { autostartEnabled, setAutostart, startedHidden } = await import('../../src/main/autostart')

const platform = process.platform
const setPlatform = (value: string): void => {
  Object.defineProperty(process, 'platform', { value })
}
const desktopFile = (): string => join(config, 'autostart', 'zarubka.desktop')

beforeEach(() => {
  config = mkdtempSync(join(tmpdir(), 'zarubka-autostart-'))
  loginItem = { openAtLogin: false, wasOpenedAtLogin: false, args: [] }
  setLoginItemSettings.mockClear()
})

afterEach(() => {
  setPlatform(platform)
  vi.unstubAllEnvs()
})

test('on macOS and Windows the system login item starts the app with --hidden', async () => {
  for (const os of ['darwin', 'win32']) {
    setPlatform(os)
    expect(autostartEnabled()).toBe(false)
    expect(await setAutostart(true)).toBe(true)
    expect(setLoginItemSettings).toHaveBeenLastCalledWith({ openAtLogin: true, args: ['--hidden'] })
    expect(await setAutostart(false)).toBe(false)
  }
})

test('on Linux an autostart entry runs the AppImage, or the app itself, with --hidden', async () => {
  setPlatform('linux')
  vi.stubEnv('APPIMAGE', '/home/me/Apps/Zarubka.AppImage')
  expect(autostartEnabled()).toBe(false)
  expect(await setAutostart(true)).toBe(true)
  const entry = readFileSync(desktopFile(), 'utf8')
  expect(entry).toContain('[Desktop Entry]\nType=Application\nName=Zarubka\n')
  expect(entry).toContain('Exec="/home/me/Apps/Zarubka.AppImage" --hidden\n')

  vi.stubEnv('APPIMAGE', undefined)
  await setAutostart(true)
  expect(readFileSync(desktopFile(), 'utf8')).toContain(`Exec="${process.execPath}" --hidden\n`)

  expect(await setAutostart(false)).toBe(false)
  expect(existsSync(desktopFile())).toBe(false)
  expect(await setAutostart(false)).toBe(false)
  expect(setLoginItemSettings).not.toHaveBeenCalled()
})

test('the window stays hidden only when the system started the app at login', () => {
  setPlatform('darwin')
  expect(startedHidden([])).toBe(false)
  loginItem.wasOpenedAtLogin = true
  expect(startedHidden([])).toBe(true)

  for (const os of ['win32', 'linux']) {
    setPlatform(os)
    expect(startedHidden(['zarubka'])).toBe(false)
    expect(startedHidden(['zarubka', '--hidden'])).toBe(true)
  }
})
