import { expect, test } from 'vitest'
import {
  byDueDate,
  daysUntil,
  findDates,
  localToday,
  taskDate,
  urgentTaskCount
} from '../../src/shared/dates'
import { findTasks } from '../../src/shared/tags'
import type { Project } from '../../src/shared/types'

test('a date is @YYYY-MM-DD or @DD.MM.YYYY after a space or at the start', () => {
  expect(
    findDates('@2026-12-20 і @05.01.2027, x@2026-12-20, @2026-12-20x, @2026-02-30, @31.04.2026')
  ).toEqual([
    { from: 0, to: 11, iso: '2026-12-20' },
    { from: 14, to: 25, iso: '2027-01-05' }
  ])
})

test('a task takes its first date', () => {
  expect(taskDate('- [ ] продовжити домен @20.12.2026 або @2026-12-31')).toBe('2026-12-20')
  expect(taskDate('- [ ] без дати')).toBeNull()
})

test('today is the local calendar date, and days count across months', () => {
  expect(localToday(new Date(2026, 11, 4, 23, 59))).toBe('2026-12-04')
  expect(localToday(new Date(2027, 0, 9))).toBe('2027-01-09')
  expect(daysUntil('2027-01-02', '2026-12-30')).toBe(3)
  expect(daysUntil('2026-12-01', '2026-12-04')).toBe(-3)
})

const at = '2026-12-01T10:00:00.000Z'
const projects: Project[] = [
  {
    id: 'a',
    name: 'A',
    content:
      '- [ ] без дати\n- [ ] пізніше @2026-12-20\n- [ ] прострочена @01.12.2026\n- [x] виконана @2026-11-01',
    createdAt: at,
    updatedAt: at
  },
  {
    id: 'b',
    name: 'B',
    content: '- [ ] сьогодні @2026-12-04\n- [ ] теж без дати',
    createdAt: at,
    updatedAt: at
  }
]

test('open tasks go by date, the undated ones after them in their own order', () => {
  expect(byDueDate(findTasks(projects, false)).map((r) => r.text)).toEqual([
    '- [ ] прострочена @01.12.2026',
    '- [ ] сьогодні @2026-12-04',
    '- [ ] пізніше @2026-12-20',
    '- [ ] без дати',
    '- [ ] теж без дати'
  ])
})

test('urgent tasks are the open ones due today or before', () => {
  expect(urgentTaskCount(projects, '2026-12-04')).toBe(2)
  expect(urgentTaskCount(projects, '2026-11-30')).toBe(0)
})
