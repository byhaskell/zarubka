import { expect, test } from 'vitest'
import {
  bundleMarkdown,
  isSubproject,
  projectBundle,
  orderedProjects,
  projectLabel,
  withImported,
  withoutProject
} from '../../src/shared/projects'
import { emptyVaultData, type Project } from '../../src/shared/types'

const P = (id: string, name: string, parentId?: string, content = ''): Project => ({
  id,
  name,
  content,
  parentId,
  createdAt: '',
  updatedAt: ''
})
const ps = [P('a', 'CRM'), P('b', 'Сайт'), P('a1', 'Доступи', 'a'), P('x', 'Сирота', 'gone')]

test('projectLabel', () => {
  expect(projectLabel(ps[2], ps)).toBe('CRM › Доступи')
  expect(projectLabel(ps[0], ps)).toBe('CRM')
  expect(projectLabel(ps[3], ps)).toBe('Сирота')
})

test('orderedProjects puts children under parent, orphans top-level, legacy data unchanged', () => {
  expect(orderedProjects(ps).map((p) => p.id)).toEqual(['a', 'a1', 'b', 'x'])
  expect(orderedProjects([P('q', 'Q'), P('r', 'R')]).map((p) => p.id)).toEqual(['q', 'r'])
})

test('withoutProject removes children', () =>
  expect(withoutProject(ps, 'a').map((p) => p.id)).toEqual(['b', 'x']))

test('bundleMarkdown: parent text, then sections, tags excluded everywhere', () => {
  const b = [
    P('a', 'CRM', undefined, 'план\n\nkey #доступи\npass'),
    P('a1', 'Обговорення', 'a', 'нотатка\n\nx #доступи')
  ]
  expect(bundleMarkdown(b, ['доступи'])).toBe('план\n\n\n## Обговорення\n\nнотатка\n')
})

test('withImported remaps parentId; missing parent → top level', () => {
  const d = withImported(emptyVaultData(), [
    { id: 'old', name: 'CRM', content: '' },
    { id: 'old2', name: 'Доступи', content: '', parentId: 'old' },
    { id: 'old3', name: 'Сирота', content: '', parentId: 'nope' }
  ])
  const [crm, sub, orphan] = d.projects
  expect(sub.parentId).toBe(crm.id)
  expect(crm.id).not.toBe('old')
  expect(orphan.parentId).toBeUndefined()
})

test('withImported keeps names unique like before', () => {
  const d = withImported({ ...emptyVaultData(), projects: [P('z', 'CRM')] }, [
    { name: 'CRM', content: '' }
  ])
  expect(d.projects.map((p) => p.name)).toEqual(['CRM', 'CRM (імпорт)'])
})

test('withImported: subprojects of a new parent keep their names', () => {
  const d = withImported(
    { ...emptyVaultData(), projects: [P('z', 'CRM'), P('z1', 'Доступи', 'z')] },
    [
      { id: 'o', name: 'CRM', content: '' },
      { id: 'o1', name: 'Доступи', content: '', parentId: 'o' }
    ]
  )
  expect(d.projects.slice(2).map((p) => p.name)).toEqual(['CRM (імпорт)', 'Доступи'])
})

test('withImported keeps one level: a grandchild is attached to nobody', () => {
  const d = withImported(emptyVaultData(), [
    { id: 'r', name: 'R', content: '' },
    { id: 'c', name: 'C', content: '', parentId: 'r' },
    { id: 'g', name: 'G', content: '', parentId: 'c' }
  ])
  const [r, c, g] = d.projects
  expect(c.parentId).toBe(r.id)
  expect(g.parentId).toBeUndefined()
})

test('projectBundle puts the root first whatever the stored order', () => {
  const stored = [P('a1', 'Діти', 'a'), P('a', 'Батько')]
  expect(projectBundle(stored, 'a').map((p) => p.id)).toEqual(['a', 'a1'])
})

test('isSubproject is false for an orphan', () => {
  expect(isSubproject(ps[2], ps)).toBe(true)
  expect(isSubproject(ps[3], ps)).toBe(false)
  expect(isSubproject(ps[0], ps)).toBe(false)
})
