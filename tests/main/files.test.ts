import { expect, test } from 'vitest'
import { textFileToProject } from '../../src/main/textImport'
import { tagBlocks } from '../../src/shared/tags'

test('textFileToProject normalizes line endings and strips extension', () => {
  const r = textFileToProject('CRM-бот.md', 'a #доступи\r\nhost\r\n\r\nb')
  expect(r).toEqual({ name: 'CRM-бот', content: 'a #доступи\nhost\n\nb' })
  expect(tagBlocks(r.content)).toEqual([{ tag: 'доступи', startLine: 0, endLine: 1 }])
})

test('textFileToProject handles old Mac line endings, BOM and dotted names', () => {
  expect(textFileToProject('notes.v2.txt', '﻿a\rb')).toEqual({ name: 'notes.v2', content: 'a\nb' })
})
