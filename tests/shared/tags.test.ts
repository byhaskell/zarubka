import { expect, test } from 'vitest'
import { BUILTIN_TAGS, MAX_NAME_CHARS, MAX_TAG_CHARS, type Project } from '../../src/shared/types'
import {
  findTagBlocks,
  findTasks,
  lineTags,
  openTaskCount,
  searchProjects,
  tagBlocks,
  tagCounts,
  taskState,
  toggleTask,
  addTaskMarker,
  toggleTagOnLine,
  stripTagBlocks,
  uniqueName,
  tagBlocksOf,
  nextTagLine
} from '../../src/shared/tags'

const p = (content: string, name = 'P'): Project => ({
  id: name,
  name,
  content,
  createdAt: '',
  updatedAt: ''
})

test('lineTags: real tags, lowercase, unique', () => {
  expect(lineTags('staging #Доступи and #доступи #idea-2')).toEqual(['доступи', 'idea-2'])
  expect(lineTags('#ідея на початку')).toEqual(['ідея'])
})

test('lineTags: not tags', () => {
  for (const s of ['https://x.io/a#anchor', '#123', 'C# code', '# Заголовок', '&#39;', 'a#b'])
    expect(lineTags(s)).toEqual([])
})

test('taskState', () => {
  expect(taskState('- [ ] зробити')).toBe('open')
  expect(taskState('  * [x] зроблено')).toBe('done')
  expect(taskState('[X] теж')).toBe('done')
  expect(taskState('[ ]без пробілу')).toBe(null)
  expect(taskState('текст [ ] всередині')).toBe(null)
})

test('tagBlocks: until blank line, whitespace-only counts as blank', () => {
  const c = 'вище\nstaging #доступи\nhost: 1\npass: 2\n   \nінше'
  expect(tagBlocks(c)).toEqual([{ tag: 'доступи', startLine: 1, endLine: 3 }])
})

test('tagBlocks: tag on last line, two tags on one line', () => {
  expect(tagBlocks('a\nb #x #y')).toEqual([
    { tag: 'x', startLine: 1, endLine: 1 },
    { tag: 'y', startLine: 1, endLine: 1 }
  ])
})

test('findTagBlocks returns one ref per block with blockLines', () => {
  const r = findTagBlocks([p('s #доступи\nhost\n\nq #доступи')], 'Доступи')
  expect(r).toEqual([
    { projectId: 'P', projectName: 'P', line: 0, text: 's #доступи', blockLines: 2 },
    { projectId: 'P', projectName: 'P', line: 3, text: 'q #доступи', blockLines: 1 }
  ])
})

test('findTasks splits open/done', () => {
  const ps = [p('- [ ] a\n- [x] b\nc')]
  expect(findTasks(ps, false).map((r) => r.text)).toEqual(['- [ ] a'])
  expect(findTasks(ps, true).map((r) => r.line)).toEqual([1])
})

test('searchProjects: case-insensitive, every match, empty query → []', () => {
  const ps = [p('Host A\nhost b'), p('nothing', 'Q')]
  expect(searchProjects(ps, 'HOST').map((r) => r.line)).toEqual([0, 1])
  expect(searchProjects(ps, '   ')).toEqual([])
})

test('tagCounts includes styled tags with 0 and counts blocks', () => {
  expect(tagCounts([p('a #ідея\nb\n\nc #ідея #нове')], BUILTIN_TAGS.uk)).toEqual(
    expect.arrayContaining([
      { tag: 'доступи', count: 0 },
      { tag: 'ідея', count: 2 },
      { tag: 'нове', count: 1 }
    ])
  )
})

test('openTaskCount', () => expect(openTaskCount([p('- [ ] a\n- [x] b'), p('[ ] c')])).toBe(2))

test('toggleTask', () => {
  expect(toggleTask('  - [ ] a')).toBe('  - [x] a')
  expect(toggleTask('[X] a')).toBe('[ ] a')
  expect(toggleTask('просто')).toBe('просто')
})

test('addTaskMarker keeps indent', () => {
  expect(addTaskMarker('  купити')).toBe('  - [ ] купити')
  expect(addTaskMarker('- [x] є')).toBe('- [x] є')
})

test('toggleTagOnLine', () => {
  expect(toggleTagOnLine('host 1  ', 'доступи')).toBe('host 1 #доступи')
  expect(toggleTagOnLine('host #Доступи 1', 'доступи')).toBe('host 1')
  expect(toggleTagOnLine('#доступи host', 'доступи')).toBe('host')
})

test('toggleTagOnLine on an empty line adds no leading space', () => {
  expect(toggleTagOnLine('', 'ідея')).toBe('#ідея')
  expect(toggleTagOnLine('  ', 'ідея')).toBe('#ідея')
})

test('stripTagBlocks removes whole block incl. tasks inside, keeps the rest', () => {
  const c = 'нотатка\n\nstaging #доступи\n- [ ] змінити пароль\npass: 1\n\nкінець'
  expect(stripTagBlocks(c, ['доступи'])).toBe('нотатка\n\n\nкінець')
  expect(stripTagBlocks(c, [])).toBe(c)
})

test('uniqueName', () => {
  expect(uniqueName('A', ['B'])).toBe('A')
  expect(uniqueName('A', ['A'])).toBe('A (імпорт)')
  expect(uniqueName('A', ['A', 'A (імпорт)'])).toBe('A (імпорт 2)')
})

test('lineTags: tag right after punctuation counts', () => {
  expect(lineTags('pass (#доступи)')).toEqual(['доступи'])
  expect(lineTags('**#ідея** тут')).toEqual(['ідея'])
  expect(lineTags('пароль:#доступи')).toEqual(['доступи'])
})

test('lineTags: still not tags inside urls and words', () => {
  for (const s of ['https://x.io/#anchor', 'https://x.io/a?b=1#frag', 'foo-#bar', 'a_#b'])
    expect(lineTags(s)).toEqual([])
})

test('stripTagBlocks removes a block tagged after punctuation', () => {
  expect(stripTagBlocks('a\n\nprod (#доступи)\npass 1\n\nb', ['доступи'])).toBe('a\n\n\nb')
})

test('toggleTagOnLine removes a tag that follows punctuation', () => {
  expect(toggleTagOnLine('pass (#доступи)', 'доступи')).toBe('pass ()')
})

test('tagBlocksOf caches per project object', () => {
  const a = p('x #ідея')
  expect(tagBlocksOf(a)).toBe(tagBlocksOf(a))
  expect(tagBlocksOf({ ...a, content: 'y #доступи' })).toEqual([
    { tag: 'доступи', startLine: 0, endLine: 0 }
  ])
})

test('result labels include the parent project', () => {
  const parent: Project = { id: 'a', name: 'CRM', content: '', createdAt: '', updatedAt: '' }
  const child: Project = { ...parent, id: 'a1', name: 'Доступи', parentId: 'a', content: '- [ ] t' }
  expect(findTasks([parent, child], false)[0].projectName).toBe('CRM › Доступи')
})

test('lineTags: a tag longer than MAX_TAG_CHARS is not a tag at all', () => {
  const longest = 'a'.repeat(MAX_TAG_CHARS)
  expect(lineTags(`x #${longest} y`)).toEqual([longest])
  expect(lineTags(`x #${longest}b y`)).toEqual([])
  expect(lineTags(`x #${longest}b #ok`)).toEqual(['ok'])
  // lowercasing İ gives two code units; the stored style name still fits
  const dotted = lineTags(`#${'İ'.repeat(MAX_TAG_CHARS)}`)[0]
  expect(dotted.length).toBeLessThanOrEqual(MAX_NAME_CHARS)
})

test('the next or previous tagged line is found around the cursor, wrapping at the ends', () => {
  const lines = ['intro', 'host #доступи', 'user: x', '', 'idea #ідея', 'db #доступи']
  expect(nextTagLine(lines, 0, 1)).toBe(1)
  expect(nextTagLine(lines, 1, 1)).toBe(4)
  expect(nextTagLine(lines, 5, 1)).toBe(1)
  expect(nextTagLine(lines, 4, -1)).toBe(1)
  expect(nextTagLine(lines, 1, -1)).toBe(5)
  expect(nextTagLine(lines, 1, 1, 'доступи')).toBe(5)
  expect(nextTagLine(lines, 5, 1, 'доступи')).toBe(1)
})

test('without another tagged line there is nowhere to go', () => {
  expect(nextTagLine(['a', 'b'], 0, 1)).toBeNull()
  expect(nextTagLine(['only #ідея', 'b'], 0, 1)).toBeNull()
  expect(nextTagLine(['x #ідея', 'y #доступи'], 0, 1, 'ідея')).toBeNull()
})
