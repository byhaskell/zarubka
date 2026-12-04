import { globalShortcut } from 'electron'
import { readPrefs, writePrefs } from './prefs'

export const SHORTCUT = 'CommandOrControl+Shift+Space'
// Ctrl+Option+Space switches the input source on macOS, so Shift joins in
export const CAPTURE_SHORTCUT = 'CommandOrControl+Alt+Shift+Space'

function readEnabled(): boolean {
  return readPrefs().globalShortcut !== false
}

let toggle: () => void
let capture: () => void

function apply(enabled: boolean): { enabled: boolean; registered: boolean } {
  globalShortcut.unregister(SHORTCUT)
  globalShortcut.unregister(CAPTURE_SHORTCUT)
  if (enabled) {
    globalShortcut.register(SHORTCUT, () => toggle())
    globalShortcut.register(CAPTURE_SHORTCUT, () => capture())
  }
  return globalShortcutState()
}

export function initGlobalShortcut(onToggle: () => void, onCapture: () => void): void {
  toggle = onToggle
  capture = onCapture
  apply(readEnabled())
}

export function globalShortcutState(): { enabled: boolean; registered: boolean } {
  return {
    enabled: readEnabled(),
    registered:
      globalShortcut.isRegistered(SHORTCUT) && globalShortcut.isRegistered(CAPTURE_SHORTCUT)
  }
}

export async function setGlobalShortcutEnabled(
  enabled: boolean
): Promise<{ enabled: boolean; registered: boolean }> {
  await writePrefs({ globalShortcut: enabled })
  return apply(enabled)
}
