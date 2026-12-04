import { expect, test } from 'vitest'
import { findLinkedProject, linksIn, renameWithLinks } from '../../src/shared/links'
import type { Project } from '../../src/shared/types'

const at = '2026-12-01T10:00:00.000Z'
const project = (id: string, name: string, content = '', parentId?: string): Project => ({
  id,
  name,
  content,
  createdAt: at,
  updatedAt: at,
  ...(parentId ? { parentId } : {})
})

const projects = (): Project[] => [
  project('site', 'Сайт', 'див. [[Сервери]]'),
  project('site-access', 'Доступи', '', 'site'),
  project('access', 'Доступи', 'для [[сайт]] і [[Сайт › Доступи]], а ще [[Доступи]]'),
  project('servers', 'Сервери', 'нічого')
]

test('links are the names in double brackets, trimmed; empty brackets are not links', () => {
  expect(linksIn('a [[Сервери]] b [[ Сайт › Доступи ]] [[]] [[ ]] [x] [[a\nb]]')).toEqual([
    { from: 2, to: 13, name: 'Сервери' },
    { from: 16, to: 36, name: 'Сайт › Доступи' }
  ])
})

test('a link finds a project by its full label first, then by its own name, in any case', () => {
  const all = projects()
  expect(findLinkedProject(all, 'САЙТ › доступи')?.id).toBe('site-access')
  expect(findLinkedProject(all, 'доступи')?.id).toBe('access')
  expect(findLinkedProject(all, 'сервери')?.id).toBe('servers')
  expect(findLinkedProject(all, 'Нема')).toBeUndefined()
})

test('renaming a project rewrites the links to it and to its subprojects, keeping their form', () => {
  const before = projects()
  const after = renameWithLinks(before, 'site', 'Web', '2026-12-05T00:00:00.000Z')
  expect(after.find((p) => p.id === 'site')).toMatchObject({
    name: 'Web',
    updatedAt: '2026-12-05T00:00:00.000Z'
  })
  expect(after.find((p) => p.id === 'access')?.content).toBe(
    'для [[Web]] і [[Web › Доступи]], а ще [[Доступи]]'
  )
  // projects without a changed link stay the same objects
  expect(after.find((p) => p.id === 'servers')).toBe(before.find((p) => p.id === 'servers'))
  expect(after.find((p) => p.id === 'site')?.content).toBe('див. [[Сервери]]')
})

test('renaming a subproject rewrites its short and full links', () => {
  const after = renameWithLinks(
    [project('a', 'A'), project('b', 'B', '', 'a'), project('c', 'C', '[[b]] [[A › B]] [[X]]')],
    'b',
    'Beta',
    at
  )
  expect(after[2].content).toBe('[[Beta]] [[A › Beta]] [[X]]')
})
