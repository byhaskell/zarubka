import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Project } from '../../src/shared/types'

let userData: string
let supported = true
const shown: { body: string; click: () => void }[] = []

vi.mock('electron', () => ({
  app: { getPath: () => userData, getPreferredSystemLanguages: () => ['uk'] },
  Notification: class {
    static isSupported = (): boolean => supported
    click = (): void => {}
    constructor(readonly options: { title: string; body: string }) {}
    on(_event: 'click', cb: () => void): void {
      this.click = cb
    }
    show(): void {
      shown.push({ body: this.options.body, click: this.click })
    }
  }
}))

const { remindersEnabled, remindIfDue, setReminders, storeReminderDates } = await import(
  '../../src/main/reminders'
)
const { readPrefs, writePrefs } = await import('../../src/main/prefs')

const at = '2026-12-01T10:00:00.000Z'
const project = (content: string): Project[] => [
  { id: 'p', name: 'P', content, createdAt: at, updatedAt: at }
]
const prefsFile = (): string => join(userData, 'prefs.json')
const morning = new Date(2026, 11, 4, 9, 0)
// prefs writes run one after another, so an empty one ends after those already started;
// it fails too where the test makes writes fail
const settle = (): Promise<void> => writePrefs({}).catch(() => {})

beforeEach(() => {
  userData = mkdtempSync(join(tmpdir(), 'zarubka-reminders-'))
  supported = true
  shown.length = 0
})

test('a save keeps only the dates outside the vault, never the text', async () => {
  storeReminderDates(project('- [ ] таємна задача @2026-12-04\nкод #secrets @2026-12-10\nkey: x'))
  await settle()
  const file = readFileSync(prefsFile(), 'utf8')
  expect(JSON.parse(file).reminderDates).toEqual({ tasks: ['2026-12-04'], secrets: ['2026-12-10'] })
  expect(file).not.toContain('таємна')
  expect(file).not.toContain('key')
})

test('from 9:00, once a day, a notification counts the tasks and secrets; a click opens them', async () => {
  const open = vi.fn()
  storeReminderDates(
    project(
      '- [ ] a @2026-12-04\n- [ ] b @2026-12-04\n- [ ] c @2026-12-01\nт #secrets @2026-12-06\nk: v'
    )
  )
  await settle()
  remindIfDue(new Date(2026, 11, 4, 8, 59), open)
  expect(shown).toHaveLength(0)

  remindIfDue(morning, open)
  expect(shown.map((n) => n.body)).toEqual([
    'Задачі на сьогодні: 2 · Прострочені: 1 · Доступи спливають: 1'
  ])
  shown[0].click()
  expect(open).toHaveBeenCalledOnce()

  await settle()
  remindIfDue(new Date(2026, 11, 4, 15, 0), open)
  expect(shown).toHaveLength(1)
  remindIfDue(new Date(2026, 11, 5, 9, 30), open)
  expect(shown).toHaveLength(2)
})

test('only what is there gets named; with nothing due there is no notification', async () => {
  storeReminderDates(project('- [ ] c @2026-12-01\n- [ ] later @2026-12-30'))
  await settle()
  remindIfDue(morning, () => {})
  expect(shown.map((n) => n.body)).toEqual(['Прострочені: 1'])

  storeReminderDates(project('- [ ] later @2026-12-30'))
  await settle()
  remindIfDue(new Date(2026, 11, 5, 9, 0), () => {})
  expect(shown).toHaveLength(1)
})

test('without stored dates, with a broken file or no notification support, nothing is shown', async () => {
  remindIfDue(morning, () => {})
  writeFileSync(prefsFile(), '{"reminderDates":{"tasks":"x"}}')
  remindIfDue(new Date(2026, 11, 5, 9, 0), () => {})
  storeReminderDates(project('- [ ] a @2026-12-06'))
  await settle()
  supported = false
  remindIfDue(new Date(2026, 11, 6, 9, 0), () => {})
  expect(shown).toHaveLength(0)
})

test('turned off, nothing is kept or shown; turned on again, the last dates come back', async () => {
  expect(remindersEnabled()).toBe(true)
  storeReminderDates(project('- [ ] a @2026-12-04'))
  await settle()

  expect(await setReminders(false)).toBe(false)
  expect(readPrefs().reminderDates).toBeUndefined()
  storeReminderDates(project('- [ ] a @2026-12-04\n- [ ] b @2026-12-04'))
  await settle()
  expect(readPrefs().reminderDates).toBeUndefined()
  remindIfDue(morning, () => {})
  expect(shown).toHaveLength(0)

  expect(await setReminders(true)).toBe(true)
  expect(readPrefs().reminderDates).toEqual({ tasks: ['2026-12-04', '2026-12-04'], secrets: [] })
})

test('a failed write is logged, not thrown', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  userData = join(userData, 'missing')
  storeReminderDates(project('- [ ] a @2026-12-04'))
  remindIfDue(morning, () => {})
  await settle()
  expect(error.mock.calls.map(([message]) => message)).toEqual([
    'Reminder dates not saved:',
    'Reminder day not saved:'
  ])
  error.mockRestore()
})

test('saves that leave the dates as they were do not touch the file', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  storeReminderDates(project('- [ ] a @2026-12-04'))
  await vi.waitFor(() =>
    expect(readPrefs().reminderDates).toEqual({ tasks: ['2026-12-04'], secrets: [] })
  )
  // a write would now fail and be logged
  chmodSync(prefsFile(), 0o444)
  storeReminderDates(project('- [ ] a, edited @2026-12-04'))
  await settle()
  expect(error).not.toHaveBeenCalled()
  error.mockRestore()
})
