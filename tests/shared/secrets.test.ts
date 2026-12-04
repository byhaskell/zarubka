import { describe, expect, test } from 'vitest'
import { findTagBlocks, findTasks, searchProjects } from '../../src/shared/tags'
import type { LineRef, Project } from '../../src/shared/types'
import {
  filterRefs,
  isSecretTag,
  searchVisible,
  maskRefs,
  SECRET_TAG,
  SECRET_TAG_EN,
  secretRanges
} from '../../src/shared/secrets'

test('masks everything after the first colon, whole line otherwise', () => {
  expect(secretRanges('x #доступи\nurl: https://a.b\npass 1\n\nno')).toEqual([
    { line: 1, from: 5, to: 16, value: 'https://a.b' },
    { line: 2, from: 0, to: 6, value: 'pass 1' }
  ])
})

test('keeps indentation and the tag line visible', () => {
  expect(secretRanges('db #доступи\n  key:  v1 ')).toEqual([
    { line: 1, from: 8, to: 10, value: 'v1' }
  ])
})

test('ignores other tags and empty values', () => {
  expect(secretRanges('a #ідея\nurl: x')).toEqual([])
  expect(secretRanges('a #доступи\nuser:')).toEqual([])
})

test('a line covered by two #доступи blocks is listed once', () => {
  expect(secretRanges('a #доступи\nb #доступи\npass 1').map((r) => r.value)).toEqual(['pass 1'])
})

test('maskRefs hides #доступи values in result lists', () => {
  const project = {
    id: 'p',
    name: 'P',
    content: 'srv #доступи\npass: hunter2\n\npass: open',
    createdAt: '',
    updatedAt: ''
  }
  const refs = [
    { projectId: 'p', projectName: 'P', line: 1, text: 'pass: hunter2' },
    { projectId: 'p', projectName: 'P', line: 3, text: 'pass: open' }
  ]
  expect(maskRefs(refs, [project]).map((r) => r.text)).toEqual(['pass: ••••••••', 'pass: open'])
})

test('maskRefs leaves a line of a project it was not given as is', () => {
  const refs = [{ projectId: 'gone', projectName: 'G', line: 0, text: 'pass: open' }]
  expect(maskRefs(refs, [])).toEqual(refs)
})

test('an image line in a #доступи block is not a secret', () => {
  const ref = '![](att:0123456789abcdef)'
  expect(secretRanges(`srv #доступи\n${ref}\nvpn: ${ref}\npass: x`)).toEqual([
    { line: 3, from: 6, to: 7, value: 'x' }
  ])
})

test('#secrets marks a block of credentials like #доступи', () => {
  const content = 'db #secrets\nuser: admin\npass: x1\nnext #secrets\nkey: k'
  expect(secretRanges(content)).toEqual(secretRanges(content.replaceAll('#secrets', '#доступи')))
  expect(secretRanges(content).map((r) => r.value)).toEqual(['admin', 'x1', 'k'])
})

test('isSecretTag knows both names and nothing else', () => {
  expect(isSecretTag(SECRET_TAG)).toBe(true)
  expect(isSecretTag(SECRET_TAG_EN)).toBe(true)
  expect(isSecretTag('secret')).toBe(false)
  expect(isSecretTag('ідея')).toBe(false)
})

test('maskRefs hides #secrets values in result lists', () => {
  const project = {
    id: 'p',
    name: 'P',
    content: 'srv #secrets\npass: hunter2',
    createdAt: '',
    updatedAt: ''
  }
  const refs = [{ projectId: 'p', projectName: 'P', line: 1, text: 'pass: hunter2' }]
  expect(maskRefs(refs, [project]).map((r) => r.text)).toEqual(['pass: ••••••••'])
})

describe('filterRefs', () => {
  const at = '2026-12-01T10:00:00.000Z'
  const projects: Project[] = [
    {
      id: 'a',
      name: 'Mobile',
      content: 'staging #доступи #prod\nhost: db-1\npassword: s3cret\n\n- [ ] deploy prod',
      createdAt: at,
      updatedAt: at
    },
    {
      id: 'b',
      name: 'Site',
      content: 'web #доступи\nhost: web-2\n\n- [ ] renew domain\n- [ ] new logo',
      createdAt: at,
      updatedAt: at
    }
  ]
  const blocks = findTagBlocks(projects, 'доступи')
  const names = (refs: LineRef[]): string[] => refs.map((r) => r.projectName)

  test('a block stays when its project name and whole text hold every word', () => {
    expect(names(filterRefs(blocks, projects, '#PROD host'))).toEqual(['Mobile'])
    expect(names(filterRefs(blocks, projects, 'site web'))).toEqual(['Site'])
    expect(names(filterRefs(blocks, projects, 'host'))).toEqual(['Mobile', 'Site'])
    expect(filterRefs(blocks, projects, 'prod web')).toEqual([])
  })

  test('hidden values do not match, and a blank filter keeps everything', () => {
    expect(filterRefs(blocks, projects, 's3cret')).toEqual([])
    expect(filterRefs(blocks, projects, 'db-1')).toEqual([])
    expect(filterRefs(blocks, projects, '  ')).toBe(blocks)
  })

  test('a task is matched by its own line and its project', () => {
    const tasks = findTasks(projects, false)
    expect(filterRefs(tasks, projects, 'prod').map((r) => r.text)).toEqual(['- [ ] deploy prod'])
    expect(filterRefs(tasks, projects, 'site').map((r) => r.text)).toEqual([
      '- [ ] renew domain',
      '- [ ] new logo'
    ])
  })

  test('search keeps only lines where the query is in the visible text', () => {
    const find = (query: string): string[] =>
      searchVisible(searchProjects(projects, query), projects, query).map((r) => r.text)
    expect(find('s3cret')).toEqual([])
    expect(find('PASSWORD')).toEqual(['password: s3cret'])
    expect(find(' renew ')).toEqual(['- [ ] renew domain'])
  })
})
