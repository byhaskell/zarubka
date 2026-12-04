import { expect, test } from 'vitest'
import { headings } from '../../src/shared/outline'

test('markdown headings are listed with their line and level', () => {
  expect(headings('# Сервери\nтекст\n## Staging\n   ### Деталі ###\n###### Шостий')).toEqual([
    { line: 0, level: 1, text: 'Сервери' },
    { line: 2, level: 2, text: 'Staging' },
    { line: 3, level: 3, text: 'Деталі' },
    { line: 4, level: 6, text: 'Шостий' }
  ])
})

test('tags, bare hashes, seven hashes and indented code are not headings', () => {
  expect(headings('#доступи\n#\n# \n####### сім\n    # код\nа # не на початку')).toEqual([])
})

test('comments inside fenced code are not headings', () => {
  expect(headings('```bash\n# install\n```\n# Після\n~~~\n# ще код\n~~~')).toEqual([
    { line: 3, level: 1, text: 'Після' }
  ])
})
