import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'

let userData: string
let registerWorks: boolean
const shortcuts = new Map<string, () => void>()

vi.mock('electron', () => ({
  app: { getPath: () => userData },
  globalShortcut: {
    register: (accelerator: string, fn: () => void) => {
      if (registerWorks) shortcuts.set(accelerator, fn)
      return registerWorks
    },
    unregister: (accelerator: string) => shortcuts.delete(accelerator),
    isRegistered: (accelerator: string) => shortcuts.has(accelerator)
  }
}))

const {
  CAPTURE_SHORTCUT,
  SHORTCUT,
  globalShortcutState,
  initGlobalShortcut,
  setGlobalShortcutEnabled
} = await import('../../src/main/shortcut')
const prefs = (): string => join(userData, 'prefs.json')

beforeEach(() => {
  userData = mkdtempSync(join(tmpdir(), 'zarubka-shortcut-'))
  registerWorks = true
  shortcuts.clear()
})

test('with no stored choice both shortcuts are on: one toggles the window, one captures', () => {
  const toggle = vi.fn()
  const capture = vi.fn()
  initGlobalShortcut(toggle, capture)
  expect(globalShortcutState()).toEqual({ enabled: true, registered: true })
  shortcuts.get(SHORTCUT)?.()
  expect(toggle).toHaveBeenCalledOnce()
  shortcuts.get(CAPTURE_SHORTCUT)?.()
  expect(capture).toHaveBeenCalledOnce()
  expect(CAPTURE_SHORTCUT).toBe('CommandOrControl+Alt+Shift+Space')
})

test('one of the two shortcuts taken by another app counts as not registered', () => {
  initGlobalShortcut(
    () => {},
    () => {}
  )
  shortcuts.delete(CAPTURE_SHORTCUT)
  expect(globalShortcutState()).toEqual({ enabled: true, registered: false })
})

test('an unreadable prefs file counts as on', () => {
  writeFileSync(prefs(), '{broken')
  expect(globalShortcutState()).toEqual({ enabled: true, registered: false })
})

test('a stored "off" is respected at start-up', () => {
  writeFileSync(prefs(), JSON.stringify({ globalShortcut: false }))
  initGlobalShortcut(
    () => {},
    () => {}
  )
  expect(globalShortcutState()).toEqual({ enabled: false, registered: false })
})

test('switching off unregisters and is stored; switching on registers again', async () => {
  initGlobalShortcut(
    () => {},
    () => {}
  )
  expect(await setGlobalShortcutEnabled(false)).toEqual({ enabled: false, registered: false })
  expect(shortcuts.size).toBe(0)
  expect(JSON.parse(readFileSync(prefs(), 'utf8'))).toEqual({ globalShortcut: false })
  expect(await setGlobalShortcutEnabled(true)).toEqual({ enabled: true, registered: true })
  expect(globalShortcutState()).toEqual({ enabled: true, registered: true })
})

test('a shortcut taken by another app is reported as not registered', async () => {
  registerWorks = false
  expect(await setGlobalShortcutEnabled(true)).toEqual({ enabled: true, registered: false })
})

test('turning the shortcut on or off keeps the chosen language', async () => {
  writeFileSync(prefs(), '{"language":"en"}')
  await setGlobalShortcutEnabled(false)
  expect(JSON.parse(readFileSync(prefs(), 'utf8'))).toEqual({
    language: 'en',
    globalShortcut: false
  })
})
