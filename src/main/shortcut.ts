import { app, globalShortcut } from 'electron'
import { readFileSync } from 'fs'
import { writeFile } from 'fs/promises'
import { join } from 'path'

export const SHORTCUT = 'CommandOrControl+Shift+Space'

const prefsPath = (): string => join(app.getPath('userData'), 'prefs.json')

function readEnabled(): boolean {
  try {
    return JSON.parse(readFileSync(prefsPath(), 'utf8')).globalShortcut !== false
  } catch {
    return true
  }
}

let toggle: () => void = () => {}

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
  await writeFile(prefsPath(), JSON.stringify({ globalShortcut: enabled }))
  return apply(enabled)
}
