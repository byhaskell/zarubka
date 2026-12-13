import { expect, test } from 'vitest'
import {
  bundleMarkdown,
  canMove,
  deleteFromTrash,
  moveProject,
  moveToTrash,
  purgeTrash,
  restoreFromTrash,
  isSubproject,
  projectBundle,
  orderedProjects,
  projectLabel,
  withImported,
  withLine,
  withoutProject,
  withoutTemplates
} from '../../src/shared/projects'
import { emptyVaultData, type Project, type VaultData } from '../../src/shared/types'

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

test('orderedProjects puts pinned projects first, and pinned subprojects first under their parent', () => {
  const pin = (p: Project): Project => ({ ...p, pinned: true })
  const list = [
    P('a', 'CRM'),
    pin(P('b', 'Сайт')),
    P('a1', 'Доступи', 'a'),
    pin(P('a2', 'Дизайн', 'a'))
  ]
  expect(orderedProjects(list).map((p) => p.id)).toEqual(['b', 'a', 'a2', 'a1'])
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

const vault = (projects: Project[]): VaultData => ({ ...emptyVaultData(), projects })
const NOW = '2026-12-02T10:00:00.000Z'

test('moveToTrash takes the project with its children; restore brings both back', () => {
  const d = moveToTrash(vault(ps), 'a', NOW)
  expect(d.projects.map((p) => p.id)).toEqual(['b', 'x'])
  expect(d.trash?.map((t) => t.project.id)).toEqual(['a', 'a1'])
  const r = restoreFromTrash(d, 'a')
  expect(r.projects.map((p) => p.id)).toEqual(['b', 'x', 'a', 'a1'])
  expect(r.trash).toEqual([])
})

test('restoring a subproject whose parent is gone makes it top-level', () => {
  const d = moveToTrash(vault(ps), 'a1', NOW)
  const gone = { ...d, projects: d.projects.filter((p) => p.id !== 'a') }
  expect(restoreFromTrash(gone, 'a1').projects.find((p) => p.id === 'a1')).toMatchObject({
    id: 'a1',
    parentId: undefined
  })
})

test('purgeTrash drops entries older than 30 days; deleteFromTrash removes one', () => {
  const d = moveToTrash(moveToTrash(vault(ps), 'b', '2026-10-01T00:00:00.000Z'), 'x', NOW)
  expect(purgeTrash(d, new Date(NOW)).trash?.map((t) => t.project.id)).toEqual(['x'])
  expect(deleteFromTrash(d, 'x').trash?.map((t) => t.project.id)).toEqual(['b'])
})

test('canMove / moveProject keep one level', () => {
  expect(canMove(ps, 'a', 'b')).toBe(false) // has children
  expect(canMove(ps, 'b', 'a')).toBe(true)
  expect(canMove(ps, 'b', 'b')).toBe(false)
  expect(canMove(ps, 'b', 'a1')).toBe(false) // target is a subproject
  expect(canMove(ps, 'a1', null)).toBe(true)
  expect(moveProject(vault(ps), 'b', 'a').projects.find((p) => p.id === 'b')?.parentId).toBe('a')
  expect(moveProject(vault(ps), 'a1', null).projects.find((p) => p.id === 'a1')).toMatchObject({
    id: 'a1',
    parentId: undefined
  })
})

test('restoring a subproject whose parent became a subproject makes it top-level', () => {
  let d = moveToTrash(vault(ps), 'a1', NOW)
  d = moveProject(d, 'a', 'b')
  expect(restoreFromTrash(d, 'a1').projects.find((p) => p.id === 'a1')).toMatchObject({
    id: 'a1',
    parentId: undefined
  })
})

test('a vault saved before the trash existed has nothing to restore, delete or purge', () => {
  const { trash: _, ...old } = vault(ps)
  expect(restoreFromTrash(old, 'a').projects.map((p) => p.id)).toEqual(ps.map((p) => p.id))
  expect(deleteFromTrash(old, 'a').trash).toEqual([])
  expect(purgeTrash(old, new Date(NOW)).trash).toEqual([])
})

test('moveProject leaves the data as is when the move would break one-level nesting', () => {
  const d = vault(ps)
  expect(moveProject(d, 'a', 'b')).toBe(d)
})

test('withImported adds new images and keeps an existing one with the same id', () => {
  const data = { ...emptyVaultData(), attachments: { '0123456789abcdef': 'OLD' } }
  const d = withImported(data, [{ name: 'A', content: '' }], {
    '0123456789abcdef': 'NEW',
    fedcba9876543210: 'X'
  })
  expect(d.attachments).toEqual({ '0123456789abcdef': 'OLD', fedcba9876543210: 'X' })
})

test('a template stays out of the lists, is never moved and never takes subprojects', () => {
  const tpl = { ...P('t', 'Сервер', undefined, '- [ ] бекапи'), template: true }
  const all = [...ps, tpl]
  expect(withoutTemplates(all).map((p) => p.id)).toEqual(['a', 'b', 'a1', 'x'])
  expect(canMove(all, 'b', 't')).toBe(false)
  expect(canMove(all, 't', 'b')).toBe(false)
  expect(canMove(all, 't', null)).toBe(false)
})

test('withLine adds a line at the end of a project, whatever its last line ends with', () => {
  const NOW2 = '2026-12-05T10:00:00.000Z'
  const d = vault([P('e', 'E'), P('t', 'T', undefined, 'a'), P('n', 'N', undefined, 'a\n')])
  const content = (id: string, text: string): string | undefined =>
    withLine(d, id, text, NOW2).projects.find((p) => p.id === id)?.content
  expect(content('e', 'x')).toBe('x')
  expect(content('t', 'x')).toBe('a\nx')
  expect(content('n', 'x')).toBe('a\nx')
  expect(withLine(d, 't', 'x', NOW2).projects.find((p) => p.id === 't')?.updatedAt).toBe(NOW2)
  expect(withLine(d, 'gone', 'x', NOW2).projects).toEqual(d.projects)
})
