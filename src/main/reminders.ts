import { Notification } from 'electron'
import { localToday, type ReminderDates, reminderCounts, reminderDates } from '../shared/dates'
import type { Project } from '../shared/types'
import { t } from './i18n'
import { readPrefs, writePrefs } from './prefs'

const REMIND_HOUR = 9

let latest: ReminderDates = { tasks: [], secrets: [] }
// a notification that gets garbage-collected no longer reports its click
let lastShown: Notification | null = null

const isDates = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((d) => typeof d === 'string')

function storedDates(): ReminderDates | null {
  const value = readPrefs().reminderDates as Partial<ReminderDates> | undefined
  return value && isDates(value.tasks) && isDates(value.secrets)
    ? { tasks: value.tasks, secrets: value.secrets }
    : null
}

export function remindersEnabled(): boolean {
  return readPrefs().reminders !== false
}

/** Runs on every unlock and save; the dates are written only when they changed. */
export function storeReminderDates(projects: Project[]): void {
  latest = reminderDates(projects)
  if (!remindersEnabled()) return
  if (JSON.stringify(storedDates()) === JSON.stringify(latest)) return
  writePrefs({ reminderDates: latest }).catch((err) =>
    console.error('Reminder dates not saved:', err)
  )
}

export async function setReminders(enabled: boolean): Promise<boolean> {
  await writePrefs({ reminders: enabled, reminderDates: enabled ? latest : undefined })
  return enabled
}

function reminderBody(dates: ReminderDates, today: string): string {
  const counts = reminderCounts(dates, today)
  return (['today', 'overdue', 'expiring'] as const)
    .filter((key) => counts[key] > 0)
    .map((key) => t(`main.reminders.${key}`, { n: counts[key] }))
    .join(' · ')
}

/** Called at start and every minute: from 9:00 local time, at most once a day. */
export function remindIfDue(now: Date, onClick: () => void): void {
  const today = localToday(now)
  if (!remindersEnabled() || now.getHours() < REMIND_HOUR || readPrefs().remindedOn === today)
    return
  writePrefs({ remindedOn: today }).catch((err) => console.error('Reminder day not saved:', err))
  const dates = storedDates()
  const body = dates && reminderBody(dates, today)
  if (!body || !Notification.isSupported()) return
  lastShown = new Notification({ title: 'Zarubka', body })
  lastShown.on('click', onClick)
  lastShown.show()
}
