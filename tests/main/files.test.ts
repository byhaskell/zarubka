import { expect, test } from 'vitest'
import { decodeText, textFileToProject } from '../../src/main/textImport'
import { tagBlocks } from '../../src/shared/tags'

test('textFileToProject normalizes line endings and strips extension', () => {
  const r = textFileToProject('CRM-бот.md', 'a #доступи\r\nhost\r\n\r\nb')
  expect(r).toEqual({ name: 'CRM-бот', content: 'a #доступи\nhost\n\nb' })
  expect(tagBlocks(r.content)).toEqual([{ tag: 'доступи', startLine: 0, endLine: 1 }])
})

test('textFileToProject handles old Mac line endings, BOM and dotted names', () => {
  expect(textFileToProject('notes.v2.txt', '﻿a\rb')).toEqual({ name: 'notes.v2', content: 'a\nb' })
})

test('decodeText reads UTF-8 and falls back to Windows-1251', () => {
  expect(decodeText(Buffer.from('привіт', 'utf8'))).toBe('привіт')
  const cp1251 = Buffer.from([0xef, 0xf0, 0xe8, 0xe2, 0xb3, 0xf2]) // "привіт" in Windows-1251
  expect(decodeText(cp1251)).toBe('привіт')
})
