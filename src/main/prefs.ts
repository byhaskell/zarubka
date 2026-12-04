import { app } from 'electron'
import { readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/** Choices kept outside the vault: they are needed before it is unlocked. */
type Prefs = { globalShortcut?: boolean; language?: unknown }

const prefsPath = (): string => join(app.getPath('userData'), 'prefs.json')

export function readPrefs(): Prefs {
  try {
    const value = JSON.parse(readFileSync(prefsPath(), 'utf8'))
    return typeof value === 'object' && value !== null ? value : {}
  } catch {
    return {}
  }
}

export async function writePrefs(patch: Prefs): Promise<void> {
  await writeFile(prefsPath(), JSON.stringify({ ...readPrefs(), ...patch }))
}
