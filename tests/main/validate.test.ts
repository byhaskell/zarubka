import { expect, test } from 'vitest'
import {
  isAttachments,
  isExportData,
  isProjectTexts,
  isVaultData,
  fitsInVault,
  MAX_ATTACHMENT_CHARS,
  MAX_ATTACHMENTS,
  MAX_CONTENT_CHARS,
  MAX_ID_CHARS,
  MAX_IMPORT_PROJECT_CHARS,
  MAX_IMPORT_PROJECTS,
  MAX_NAME_CHARS,
  MAX_PATH_CHARS,
  MAX_PROJECTS,
  MAX_TAGS,
  MAX_VAULT_DATA_CHARS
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

test('vault data: a template flag is a boolean', () => {
  expect(isVaultData(withProjects([{ ...project, template: true }]))).toBe(true)
  expect(isVaultData(withProjects([{ ...project, template: 'yes' }]))).toBe(false)
})

test('vault data: a pin is a boolean; recent projects are a short list of ids', () => {
  expect(isVaultData(withProjects([{ ...project, pinned: true }]))).toBe(true)
  expect(isVaultData(withProjects([{ ...project, pinned: 1 }]))).toBe(false)
  const ui = (value: unknown) => ({ ...withProjects([project]), ui: value })
  expect(isVaultData(ui({}))).toBe(true)
  expect(isVaultData(ui({ recent: ['p1', 'gone'] }))).toBe(true)
  expect(isVaultData(ui({ recent: Array(11).fill('p1') }))).toBe(false)
  expect(isVaultData(ui({ recent: [1] }))).toBe(false)
  expect(isVaultData(ui('recent'))).toBe(false)
  expect(isVaultData(ui({ overviewHidden: true }))).toBe(true)
  expect(isVaultData(ui({ overviewHidden: 'yes' }))).toBe(false)
})

test('vault data: the history holds dated texts by project id, at most 50 each', () => {
  const history = (value: unknown) => ({ ...withProjects([project]), history: value })
  const snap = { at: project.createdAt, content: 'old text' }
  expect(isVaultData(history({}))).toBe(true)
  expect(isVaultData(history({ p1: [snap], gone: [snap] }))).toBe(true)
  expect(isVaultData(history({ p1: Array(50).fill(snap) }))).toBe(true)
  expect(isVaultData(history({ p1: Array(51).fill(snap) }))).toBe(false)
  expect(isVaultData(history({ p1: [{ ...snap, at: 'yesterday' }] }))).toBe(false)
  expect(isVaultData(history({ p1: [{ ...snap, content: 1 }] }))).toBe(false)
  expect(isVaultData(history({ ['x'.repeat(257)]: [snap] }))).toBe(false)
  expect(isVaultData(history([snap]))).toBe(false)
})

test('vault data: the last view is one the app can reopen; cursors are positions', () => {
  const ui = (value: unknown) => ({ ...withProjects([project]), ui: value })
  for (const lastView of [
    { kind: 'project', id: 'p1' },
    { kind: 'tag', tag: 'ідея' },
    { kind: 'tasks', done: true },
    { kind: 'settings' },
    { kind: 'trash' }
  ])
    expect(isVaultData(ui({ lastView }))).toBe(true)
  for (const lastView of [
    { kind: 'search', query: 'x' },
    { kind: 'project' },
    { kind: 'tag', tag: 1 },
    { kind: 'tasks' },
    'tasks'
  ])
    expect(isVaultData(ui({ lastView }))).toBe(false)
  expect(isVaultData(ui({ cursors: { p1: 0, p2: 120 } }))).toBe(true)
  expect(isVaultData(ui({ cursors: { p1: -1 } }))).toBe(false)
  expect(isVaultData(ui({ cursors: { p1: 1.5 } }))).toBe(false)
  expect(isVaultData(ui({ cursors: [] }))).toBe(false)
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

const ID = '0123456789abcdef'

test('attachments: accept WebP base64 keyed by a 16-hex id', () => {
  expect(isAttachments({ [ID]: 'AAAA' })).toBe(true)
  expect(isAttachments({})).toBe(true)
})

test('attachments: reject bad ids, non-canonical base64, oversized or too many entries', () => {
  expect(isAttachments({ XYZ: 'AAAA' })).toBe(false)
  expect(isAttachments({ [ID]: 'AAA' })).toBe(false)
  expect(isAttachments({ [ID]: 1 })).toBe(false)
  expect(isAttachments({ [ID]: 'A'.repeat(MAX_ATTACHMENT_CHARS + 4) })).toBe(false)
  const many = Object.fromEntries(
    Array.from({ length: MAX_ATTACHMENTS + 1 }, (_, i) => [
      i.toString(16).padStart(16, '0'),
      'AAAA'
    ])
  )
  expect(isAttachments(many)).toBe(false)
  expect(isAttachments([])).toBe(false)
  expect(isAttachments(null)).toBe(false)
})

test('vault data and exports: attachments are optional but checked', () => {
  expect(isVaultData({ ...emptyVaultData(), attachments: { [ID]: 'AAAA' } })).toBe(true)
  expect(isVaultData({ ...emptyVaultData(), attachments: { bad: 1 } })).toBe(false)
  expect(isExportData({ projects: [], attachments: { [ID]: 'AAAA' } })).toBe(true)
  expect(isExportData({ projects: [], attachments: { bad: 1 } })).toBe(false)
})

const DATE = project.createdAt
const many = <T>(n: number, make: (i: number) => T): T[] =>
  Array.from({ length: n }, (_, i) => make(i))

test('vault data: names, contents and ids are capped', () => {
  const long = (n: number): string => 'x'.repeat(n)
  expect(isVaultData(withProjects([{ ...project, name: long(MAX_NAME_CHARS) }]))).toBe(true)
  expect(isVaultData(withProjects([{ ...project, name: long(MAX_NAME_CHARS + 1) }]))).toBe(false)
  const content = long(MAX_CONTENT_CHARS)
  expect(isVaultData(withProjects([{ ...project, content }]))).toBe(true)
  expect(isVaultData(withProjects([{ ...project, content: `${content}x` }]))).toBe(false)
  expect(isVaultData(withProjects([{ ...project, id: long(MAX_ID_CHARS) }]))).toBe(true)
  expect(isVaultData(withProjects([{ ...project, id: long(MAX_ID_CHARS + 1) }]))).toBe(false)
  expect(isVaultData(withProjects([{ ...project, parentId: long(MAX_ID_CHARS + 1) }]))).toBe(false)
  const trashed = { project: { ...project, name: long(MAX_NAME_CHARS + 1) }, deletedAt: DATE }
  expect(isVaultData(withProjects([], [trashed]))).toBe(false)
})

test('vault data: project, trash and tag counts are capped', () => {
  const projects = (n: number) => many(n, (i) => ({ ...project, id: `p${i}` }))
  const trash = (n: number) =>
    many(n, (i) => ({ project: { ...project, id: `t${i}` }, deletedAt: DATE }))
  const tags = (n: number) => many(n, (i) => ({ name: `t${i}`, icon: '#', color: '' }))
  expect(isVaultData(withProjects(projects(MAX_PROJECTS)))).toBe(true)
  expect(isVaultData(withProjects(projects(MAX_PROJECTS + 1)))).toBe(false)
  expect(isVaultData(withProjects([], trash(MAX_PROJECTS)))).toBe(true)
  expect(isVaultData(withProjects([], trash(MAX_PROJECTS + 1)))).toBe(false)
  expect(isVaultData({ ...emptyVaultData(), tags: tags(MAX_TAGS) })).toBe(true)
  expect(isVaultData({ ...emptyVaultData(), tags: tags(MAX_TAGS + 1) })).toBe(false)
})

test('vault data: tag styles are capped', () => {
  const tag = { name: 'a', icon: '#', color: '#fff' }
  const long = 'x'.repeat(MAX_NAME_CHARS + 1)
  for (const field of ['name', 'icon', 'color'])
    expect(isVaultData({ ...emptyVaultData(), tags: [{ ...tag, [field]: long }] })).toBe(false)
})

test('vault data: the total size is capped, fields it does not know included', () => {
  const full = 'x'.repeat(MAX_CONTENT_CHARS)
  const mk = (id: string) => ({ ...project, id, content: full })
  // three full projects are already past the cap with their ids, dates and keys
  expect(isVaultData(withProjects([mk('a'), mk('b')]))).toBe(true)
  expect(
    isVaultData(withProjects([mk('a'), mk('b')], [{ project: mk('c'), deletedAt: DATE }]))
  ).toBe(false)
  const data = emptyVaultData()
  expect(isVaultData({ ...data, future: { a: 1, b: [true, null] } })).toBe(true)
  expect(isVaultData({ ...data, junk: [full, full, full] })).toBe(false)
  expect(isVaultData(withProjects([{ ...mk('a'), note: [full, full] }]))).toBe(false)
  expect(isVaultData({ ...data, settings: { ...data.settings, x: [full, full, full] } })).toBe(
    false
  )
  // refused by its length alone, without walking 192 Mi empty slots
  expect(isVaultData({ ...data, junk: new Array(MAX_VAULT_DATA_CHARS) })).toBe(false)
})

test('fitsInVault counts every value, however deep', () => {
  expect(fitsInVault({ a: null, b: [1, 'x', true, { c: [] }] })).toBe(true)
  const third = 'x'.repeat(MAX_VAULT_DATA_CHARS / 3)
  expect(fitsInVault([third, third])).toBe(true)
  expect(fitsInVault([[third], [[third]], { deep: { deeper: third } }])).toBe(false)
})

test('vault data: the backup folder path is capped', () => {
  const data = emptyVaultData()
  const dir = (n: number) => `/${'d'.repeat(n - 1)}`
  const withDir = (backupDir: string) => ({ ...data, settings: { ...data.settings, backupDir } })
  expect(isVaultData(withDir(dir(MAX_PATH_CHARS)))).toBe(true)
  expect(isVaultData(withDir(dir(MAX_PATH_CHARS + 1)))).toBe(false)
})
