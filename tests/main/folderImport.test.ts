import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { folderToProjects, notesInFolder } from '../../src/main/folderImport'

test('root files are projects; a folder is a project with its files, deeper ones named by path', () => {
  const projects = folderToProjects([
    { parts: ['Inbox.md'], content: 'a' },
    { parts: ['Робота', 'План.md'], content: 'b' },
    { parts: ['Робота', 'Клієнти', 'Acme.md'], content: 'c' },
    { parts: ['Дім', 'Ремонт', 'Кухня.txt'], content: 'd' }
  ])
  expect(projects).toEqual([
    { name: 'Inbox', content: 'a' },
    { id: 'folder:Робота', name: 'Робота', content: '' },
    { name: 'План', parentId: 'folder:Робота', content: 'b' },
    { name: 'Клієнти › Acme', parentId: 'folder:Робота', content: 'c' },
    { id: 'folder:Дім', name: 'Дім', content: '' },
    { name: 'Ремонт › Кухня', parentId: 'folder:Дім', content: 'd' }
  ])
})

test('Obsidian links point at the imported project; headings and aliases are dropped', () => {
  const report = folderToProjects([
    { parts: ['Inbox.md'], content: '' },
    { parts: ['Робота', 'Клієнти', 'Acme.md'], content: 'x' },
    {
      parts: ['Робота', 'Звіт.md'],
      content:
        'see [[Acme]], [[acme#Контакти|клієнт]], [[Inbox]], [[Робота/Клієнти/Acme.md]] and [[Невідома]] [[#Розділ]]'
    },
    // with two notes of one name, as in Obsidian, the first one is linked
    { parts: ['Робота', 'Inbox.md'], content: '' },
    { parts: ['Дім', 'Acme.md'], content: '' },
    { parts: ['Acme.md'], content: '' }
  ])[3]
  expect(report.content).toBe(
    'see [[Робота › Клієнти › Acme]], [[Робота › Клієнти › Acme]], [[Inbox]], [[Робота › Клієнти › Acme]] and [[Невідома]] [[#Розділ]]'
  )
})

test('the folder walk finds text files in path order and skips hidden folders and other files', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'zarubka-folder-'))
  for (const sub of ['.obsidian', '.git', 'Робота/Клієнти', 'Порожня'])
    mkdirSync(join(dir, sub), { recursive: true })
  for (const file of [
    'b.md',
    'a.txt',
    'pic.png',
    '.hidden.md',
    '.obsidian/app.md',
    '.git/HEAD.md',
    'Робота/План.markdown',
    'Робота/Клієнти/Acme.md'
  ])
    writeFileSync(join(dir, file), '')
  expect(await notesInFolder(dir, 10)).toEqual([
    ['a.txt'],
    ['b.md'],
    ['Робота', 'Клієнти', 'Acme.md'],
    ['Робота', 'План.markdown']
  ])
  // the walk stops once there are more files than may be imported
  expect(await notesInFolder(dir, 2)).toHaveLength(3)
})
