import { expect, test } from 'vitest'
import { isProjectTexts, isVaultData } from '../../src/main/validate'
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
  data.trash = [{ project, deletedAt: project.createdAt }]
  data.settings.backupDir = '/Users/me/Backups'
  expect(isVaultData(data)).toBe(true)
})

test('vault data: rejects wrong shapes and relative backup paths', () => {
  const data = emptyVaultData()
  expect(isVaultData(null)).toBe(false)
  expect(isVaultData({ ...data, projects: [{ ...project, content: 1 }] })).toBe(false)
  expect(isVaultData({ ...data, settings: { ...data.settings, autoLockMinutes: 0 } })).toBe(false)
  expect(isVaultData({ ...data, settings: { ...data.settings, backupDir: '../x' } })).toBe(false)
})

test('project texts', () => {
  expect(isProjectTexts([{ name: 'a', content: 'b', id: 'x' }])).toBe(true)
  expect(isProjectTexts([{ name: 'a' }])).toBe(false)
  expect(isProjectTexts('nope')).toBe(false)
})
