import fc from 'fast-check'
import { expect, test } from 'vitest'
import { secretRanges } from '../../src/shared/secrets'
import {
  lineTags,
  stripTagBlocks,
  tagBlocks,
  taskState,
  toggleTagOnLine,
  toggleTask
} from '../../src/shared/tags'

// text that looks like notes: tags, tasks, credentials and odd unicode mixed in
const piece = fc.oneof(
  fc.string({ unit: 'grapheme' }),
  fc.constantFrom(
    '#доступи',
    '#idea',
    '- [ ] ',
    '- [x] ',
    'pass: ',
    ':',
    '#',
    '\n',
    '\n\n',
    ' ',
    '/#a',
    '&#1',
    '![](att:0123456789abcdef)'
  )
)
const text = fc.array(piece, { maxLength: 30 }).map((parts) => parts.join(''))
const line = text.map((t) => t.replaceAll('\n', ' '))
const tag = fc.constantFrom('доступи', 'idea', 'ідея', 'tag-1', 'a_b')

test('parsing any text never throws and blocks stay inside it', () => {
  fc.assert(
    fc.property(text, (t) => {
      const count = t.split('\n').length
      for (const b of tagBlocks(t)) {
        expect(b.startLine).toBeLessThanOrEqual(b.endLine)
        expect(b.endLine).toBeLessThan(count)
      }
      stripTagBlocks(t, ['доступи'])
    }),
    { numRuns: 1000 }
  )
})

test('secret ranges point inside their line', () => {
  fc.assert(
    fc.property(text, (t) => {
      const lines = t.split('\n')
      for (const r of secretRanges(t)) {
        expect(r.from).toBeLessThanOrEqual(r.to)
        expect(r.to).toBeLessThanOrEqual(lines[r.line].length)
        expect(lines[r.line].slice(r.from, r.to)).toBe(r.value)
      }
    }),
    { numRuns: 1000 }
  )
})

test('secret values never consist of just an image reference', () => {
  fc.assert(
    fc.property(text, (t) => {
      for (const r of secretRanges(t)) expect(r.value).not.toBe('![](att:0123456789abcdef)')
    }),
    { numRuns: 1000 }
  )
})

test('toggling a tag on a line adds it, and toggling again removes it', () => {
  fc.assert(
    fc.property(line, tag, (l, t) => {
      fc.pre(!lineTags(l).includes(t))
      const added = toggleTagOnLine(l, t)
      expect(lineTags(added)).toContain(t)
      expect(lineTags(toggleTagOnLine(added, t))).not.toContain(t)
    }),
    { numRuns: 1000 }
  )
})

test('toggling a task twice gives the line back', () => {
  fc.assert(
    fc.property(line, (l) => {
      if (taskState(l)) expect(toggleTask(toggleTask(l))).toBe(l)
      else expect(toggleTask(l)).toBe(l)
    }),
    { numRuns: 1000 }
  )
})
