import { globalShortcut } from 'electron'
import { readPrefs, writePrefs } from './prefs'

export const SHORTCUT = 'CommandOrControl+Shift+Space'

function readEnabled(): boolean {
  return readPrefs().globalShortcut !== false
}

let toggle: () => void

function apply(enabled: boolean): { enabled: boolean; registered: boolean } {
  globalShortcut.unregister(SHORTCUT)
  const registered = enabled && globalShortcut.register(SHORTCUT, () => toggle())
  return { enabled, registered }
}

export function initGlobalShortcut(onToggle: () => void): void {
  toggle = onToggle
  apply(readEnabled())
}

export function globalShortcutState(): { enabled: boolean; registered: boolean } {
  return { enabled: readEnabled(), registered: globalShortcut.isRegistered(SHORTCUT) }
}

export async function setGlobalShortcutEnabled(
  enabled: boolean
): Promise<{ enabled: boolean; registered: boolean }> {
  await writePrefs({ globalShortcut: enabled })
  return apply(enabled)
}
