import { expect, test } from 'vitest'
import { backlinks, outgoingLinks, secretBlocks, sections } from '../../src/shared/overview'
import type { Project } from '../../src/shared/types'

const at = '2026-12-01T10:00:00.000Z'
const project = (id: string, name: string, content: string, parentId?: string): Project => ({
  id,
  name,
  content,
  createdAt: at,
  updatedAt: at,
  ...(parentId ? { parentId } : {})
})

test('each heading counts the tasks under it, up to the next heading', () => {
  const content = [
    'вступ',
    '- [ ] до першого заголовка',
    '## Реліз 1.4',
    '- [ ] a',
    '- [x] b',
    '- [ ] c',
    '### Нотатки',
    'текст',
    '## Потім',
    '- [x] d'
  ].join('\n')
  expect(sections(content)).toEqual([
    { line: 2, level: 2, text: 'Реліз 1.4', done: 1, total: 3 },
    { line: 6, level: 3, text: 'Нотатки', done: 0, total: 0 },
    { line: 8, level: 2, text: 'Потім', done: 1, total: 1 }
  ])
})

test('a secret block shows its name, expiry date and fields; tags and dates leave the name', () => {
  const content = [
    'staging #доступи @2026-12-18',
    'url: https://staging.example.com',
    'password: s3cret',
    '',
    '#secrets',
    'token abc',
    '',
    'ідея #ідея'
  ].join('\n')
  expect(secretBlocks(content)).toEqual([
    {
      line: 0,
      title: 'staging',
      expires: '2026-12-18',
      fields: [
        { line: 1, key: 'url', value: 'https://staging.example.com' },
        { line: 2, key: 'password', value: 's3cret' }
      ]
    },
    { line: 4, title: '', expires: null, fields: [{ line: 5, key: '', value: 'token abc' }] }
  ])
})

test('links out go to existing projects once each; links in come from other projects', () => {
  const server = project('s', 'Сервер', 'see [[Мобільний застосунок]] and [[mobile › API]]')
  const mobile = project(
    'm',
    'Мобільний застосунок',
    'Див. [[Сервер]]\nі знову [[сервер]]\n[[Немає]]\n[[API]]'
  )
  const api = project('a', 'API', 'внутрішнє [[Мобільний застосунок]]', 'm')
  const site = project('w', 'Сайт', 'нічого')
  const all = [server, mobile, api, site]
  expect(outgoingLinks(mobile, all)).toEqual([
    { projectId: 's', projectName: 'Сервер', line: 0, text: 'Див. [[Сервер]]' },
    { projectId: 'a', projectName: 'Мобільний застосунок › API', line: 3, text: '[[API]]' }
  ])
  expect(backlinks(mobile, all)).toEqual([
    {
      projectId: 's',
      projectName: 'Сервер',
      line: 0,
      text: 'see [[Мобільний застосунок]] and [[mobile › API]]'
    },
    {
      projectId: 'a',
      projectName: 'Мобільний застосунок › API',
      line: 0,
      text: 'внутрішнє [[Мобільний застосунок]]'
    }
  ])
})
