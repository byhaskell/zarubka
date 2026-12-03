import { expect, test } from 'vitest'
import {
  isExportData,
  isProjectTexts,
  isVaultData,
  MAX_IMPORT_PROJECT_CHARS,
  MAX_IMPORT_PROJECTS,
  MAX_NAME_CHARS
} from '../../src/main/validate'
import { emptyVaultData } from '../../src/shared/types'

const project = {
  id: 'p1',
  name: 'A',
  content: 'text',
  createdAt: '2026-12-02T00:00:00.000Z',
  updatedAt: '2026-12-02T00:00:00.000Z'
}

test('vault data: accepts what the app produces', () => {
  const data = emptyVaultData()
  data.projects.push(project, { ...project, id: 'p2', parentId: 'p1' })
  data.trash = [{ project: { ...project, id: 't1' }, deletedAt: project.createdAt }]
  data.settings.backupDir = '/Users/me/Backups'
  data.settings.contentProtection = false
  expect(isVaultData(data)).toBe(true)
})

test('vault data: rejects wrong shapes and relative backup paths', () => {
  const data = emptyVaultData()
  expect(isVaultData(null)).toBe(false)
  expect(isVaultData({ ...data, projects: [{ ...project, content: 1 }] })).toBe(false)
  expect(isVaultData({ ...data, settings: { ...data.settings, autoLockMinutes: 0 } })).toBe(false)
  expect(isVaultData({ ...data, settings: { ...data.settings, backupDir: '../x' } })).toBe(false)
  expect(isVaultData({ ...data, settings: { ...data.settings, contentProtection: 1 } })).toBe(false)
})

test('project texts', () => {
  expect(isProjectTexts([{ name: 'a', content: 'b', id: 'x' }])).toBe(true)
  expect(isProjectTexts([{ name: 'a' }])).toBe(false)
  expect(isProjectTexts('nope')).toBe(false)
})

const withProjects = (projects: unknown[], trash?: unknown[]): unknown => ({
  ...emptyVaultData(),
  projects,
  ...(trash ? { trash } : {})
})

test('vault data: dates must be ISO timestamps', () => {
  expect(isVaultData(withProjects([{ ...project, createdAt: '' }]))).toBe(false)
  expect(isVaultData(withProjects([{ ...project, updatedAt: 'yesterday' }]))).toBe(false)
  expect(isVaultData(withProjects([project], [{ project: { ...project, id: 't' } }]))).toBe(false)
})

test('vault data: ids are unique across projects and trash', () => {
  expect(isVaultData(withProjects([project, { ...project }]))).toBe(false)
  expect(isVaultData(withProjects([project], [{ project, deletedAt: project.createdAt }]))).toBe(
    false
  )
})

test('vault data: one nesting level; orphans allowed as the app shows them top-level', () => {
  const child = { ...project, id: 'c', parentId: 'p1' }
  expect(isVaultData(withProjects([project, child]))).toBe(true)
  expect(isVaultData(withProjects([{ ...project, parentId: 'gone' }]))).toBe(true)
  expect(isVaultData(withProjects([{ ...project, parentId: 'p1' }]))).toBe(false)
  expect(isVaultData(withProjects([project, child, { ...project, id: 'g', parentId: 'c' }]))).toBe(
    false
  )
})

test('export data: shape and limits', () => {
  expect(isExportData({ projects: [{ name: 'a', content: 'b' }] })).toBe(true)
  expect(isExportData({ projects: 'x' })).toBe(false)
  expect(isExportData([])).toBe(false)
  const many = Array.from({ length: MAX_IMPORT_PROJECTS + 1 }, () => ({ name: 'a', content: '' }))
  expect(isExportData({ projects: many })).toBe(false)
  const huge = 'x'.repeat(MAX_IMPORT_PROJECT_CHARS + 1)
  expect(isExportData({ projects: [{ name: 'a', content: huge }] })).toBe(false)
  expect(isExportData({ projects: [{ name: 'x'.repeat(MAX_NAME_CHARS + 1), content: '' }] })).toBe(
    false
  )
})
