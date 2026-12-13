import { expect, test } from 'vitest'
import { changedLines, recordHistory, restoreVersion } from '../../src/shared/history'
import type { Project, VaultData } from '../../src/shared/types'
import { emptyVaultData } from '../../src/shared/types'

const at = '2026-12-01T10:00:00.000Z'
const project = (id: string, content: string): Project => ({
  id,
  name: id,
  content,
  createdAt: at,
  updatedAt: at
})
const vault = (...projects: Project[]): VaultData => ({ ...emptyVaultData(), projects })
const edit = (data: VaultData, id: string, content: string): VaultData => ({
  ...data,
  projects: data.projects.map((p) => (p.id === id ? { ...p, content } : p))
})
const minutes = (n: number): Date => new Date(Date.parse('2026-12-13T09:00:00.000Z') + n * 60_000)

test('the text before an edit is kept, then not again for 15 minutes of work', () => {
  let data = vault(project('a', 'v1'), project('b', 'other'))
  const change = (content: string, when: Date): void => {
    data = recordHistory(data, edit(data, 'a', content), when)
  }
  change('v2', minutes(0))
  change('v3', minutes(5))
  change('v4', minutes(14))
  expect(data.history).toEqual({ a: [{ at: minutes(0).toISOString(), content: 'v1' }] })
  change('v5', minutes(15))
  expect(data.history?.a.map((s) => s.content)).toEqual(['v1', 'v4'])
})

test('changes that leave every text as it was keep no snapshot', () => {
  const data = vault(project('a', 'v1'))
  const renamed = { ...data, projects: [{ ...data.projects[0], name: 'new name' }] }
  expect(recordHistory(data, renamed, minutes(0))).toBe(renamed)
  const tags = { ...data, tags: [] }
  expect(recordHistory(data, tags, minutes(0))).toBe(tags)
})

test('snapshots live 30 days, and a project keeps at most 50', () => {
  const old = Array.from({ length: 60 }, (_, i) => ({
    at: new Date(Date.parse('2026-11-01T00:00:00.000Z') + (i * 86_400_000) / 2).toISOString(),
    content: `s${i}`
  }))
  const data = { ...vault(project('a', 'now'), project('b', 'b')), history: { a: old, b: old } }
  const next = recordHistory(data, edit(data, 'a', 'later'), new Date('2026-12-13T09:00:00.000Z'))
  // 30 days back from 13 Dec 09:00 is 13 Nov 09:00: only the snapshots from then on stay
  expect(next.history?.a.at(0)?.at).toBe('2026-11-13T12:00:00.000Z')
  expect(next.history?.a.at(-1)?.content).toBe('now')
  expect(next.history?.b.at(0)?.at).toBe('2026-11-13T12:00:00.000Z')

  const many = Array.from({ length: 50 }, (_, i) => ({
    at: minutes(-100 + i).toISOString(),
    content: `m${i}`
  }))
  const full = { ...vault(project('a', 'now')), history: { a: many } }
  const kept = recordHistory(full, edit(full, 'a', 'later'), minutes(0)).history?.a ?? []
  expect(kept).toHaveLength(50)
  expect(kept[0].content).toBe('m1')
})

test('the history of a project in the trash stays; deleted for good, it goes too', () => {
  const data = {
    ...vault(project('a', 'x')),
    history: { a: [{ at, content: 'old' }], gone: [{ at, content: 'y' }] }
  }
  const trashed: VaultData = {
    ...data,
    projects: [],
    trash: [{ project: data.projects[0], deletedAt: at }]
  }
  expect(recordHistory(data, trashed, minutes(0)).history).toEqual({ a: [{ at, content: 'old' }] })
  const emptied = { ...trashed, trash: [] }
  expect(recordHistory(trashed, emptied, minutes(0)).history).toEqual({})
})

test('restoring a version first keeps the current text, so the restore can be undone', () => {
  const data = { ...vault(project('a', 'now')), history: { a: [{ at, content: 'then' }] } }
  const restored = restoreVersion(data, 'a', 'then', minutes(0))
  expect(restored.projects[0]).toMatchObject({
    content: 'then',
    updatedAt: minutes(0).toISOString()
  })
  expect(restored.history?.a.map((s) => s.content)).toEqual(['then', 'now'])
  // the edit right after the restore is no new snapshot: the current text is already kept
  const after = recordHistory(restored, edit(restored, 'a', 'then!'), minutes(1))
  expect(after.history?.a).toHaveLength(2)
})

test('restoring into a vault without history starts it with the current text', () => {
  const restored = restoreVersion(
    vault(project('a', 'now'), project('b', 'x')),
    'a',
    'then',
    minutes(0)
  )
  expect(restored.projects.map((p) => p.content)).toEqual(['then', 'x'])
  expect(restored.history).toEqual({ a: [{ at: minutes(0).toISOString(), content: 'now' }] })
})

test('the lines of an old version that are gone or changed now are marked', () => {
  expect([...changedLines(['a', 'b', 'c', 'd'], ['a', 'B', 'c', 'e', 'd'])]).toEqual([1])
  expect([...changedLines(['x', 'y'], [])]).toEqual([0, 1])
  expect([...changedLines(['same'], ['same'])]).toEqual([])
  expect([...changedLines(['1', '2', '3', '4'], ['4', '3', '2', '1'])].length).toBe(3)
})

test('a version too long to compare line by line marks the whole differing middle', () => {
  const old = Array.from({ length: 3000 }, (_, i) => `o${i}`)
  const now = Array.from({ length: 3000 }, (_, i) => `n${i}`)
  expect(changedLines(['top', ...old], ['top', ...now]).size).toBe(3000)
})
