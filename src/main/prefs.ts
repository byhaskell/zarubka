import { app } from 'electron'
import { readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/** Choices kept outside the vault: they are needed before it is unlocked. */
type Prefs = {
  globalShortcut?: boolean
  language?: unknown
  reminders?: boolean
  reminderDates?: unknown
  remindedOn?: string
}

const prefsPath = (): string => join(app.getPath('userData'), 'prefs.json')

export function readPrefs(): Prefs {
  try {
    const value = JSON.parse(readFileSync(prefsPath(), 'utf8'))
    return typeof value === 'object' && value !== null ? value : {}
  } catch {
    return {}
  }
}

// one write at a time, so each merges into what the previous one wrote
let writing: Promise<void> = Promise.resolve()

export function writePrefs(patch: Prefs): Promise<void> {
  const next = writing.then(() =>
    writeFile(prefsPath(), JSON.stringify({ ...readPrefs(), ...patch }))
  )
  writing = next.catch(() => {})
  return next
}
