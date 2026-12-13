import { SECRET_TAG, SECRET_TAG_EN } from './secrets'
import { findTagBlocks, findTasks } from './tags'
import type { LineRef, Project } from './types'

// after a space or at the line start, so an e-mail like a@2026-12-20 is not a date
const DATE = /(?<=^|\s)@(?:(\d{4})-(\d{2})-(\d{2})|(\d{2})\.(\d{2})\.(\d{4}))(?=$|[\s,.;:!?)])/g
const DAY_MS = 24 * 60 * 60 * 1000
export const EXPIRY_WARNING_DAYS = 7

export type DateMatch = { from: number; to: number; iso: string }

function iso(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day))
  // 30 February rolls over into March: such a date does not exist
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null
  return date.toISOString().slice(0, 10)
}

export function findDates(text: string): DateMatch[] {
  return [...text.matchAll(DATE)].flatMap((m) => {
    const [, y, mo, d, d2, mo2, y2] = m
    const value = y ? iso(+y, +mo, +d) : iso(+y2, +mo2, +d2)
    return value ? [{ from: m.index, to: m.index + m[0].length, iso: value }] : []
  })
}

export function taskDate(line: string): string | null {
  return findDates(line)[0]?.iso ?? null
}

export function localToday(now = new Date()): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(date) - Date.parse(today)) / DAY_MS)
}

/** Dated tasks first, earliest on top; the undated keep their order after them. */
export function byDueDate(refs: LineRef[]): LineRef[] {
  const dated = refs.filter((r) => taskDate(r.text))
  dated.sort((a, b) => (taskDate(a.text) as string).localeCompare(taskDate(b.text) as string))
  return [...dated, ...refs.filter((r) => !taskDate(r.text))]
}

/** Open tasks due today or earlier. */
export function urgentTaskCount(projects: Project[], today: string): number {
  return findTasks(projects, false).filter((r) => {
    const due = taskDate(r.text)
    return due !== null && due <= today
  }).length
}

/** Secret blocks whose tag line holds a date that is past or less than a week away. */
export function expiringSecretCount(projects: Project[], today: string): number {
  return [SECRET_TAG, SECRET_TAG_EN]
    .flatMap((tag) => findTagBlocks(projects, tag))
    .filter((r) => {
      const expires = taskDate(r.text)
      return expires !== null && daysUntil(expires, today) <= EXPIRY_WARNING_DAYS
    }).length
}

/** What reminders need while the vault is locked: dates only, no text. */
export type ReminderDates = { tasks: string[]; secrets: string[] }

const sortedDates = (refs: LineRef[]): string[] =>
  refs.flatMap((r) => taskDate(r.text) ?? []).sort()

export function reminderDates(projects: Project[]): ReminderDates {
  return {
    tasks: sortedDates(findTasks(projects, false)),
    secrets: sortedDates([SECRET_TAG, SECRET_TAG_EN].flatMap((tag) => findTagBlocks(projects, tag)))
  }
}

export function reminderCounts(
  { tasks, secrets }: ReminderDates,
  today: string
): { today: number; overdue: number; expiring: number } {
  return {
    today: tasks.filter((d) => d === today).length,
    overdue: tasks.filter((d) => d < today).length,
    expiring: secrets.filter((d) => daysUntil(d, today) <= EXPIRY_WARNING_DAYS).length
  }
}
