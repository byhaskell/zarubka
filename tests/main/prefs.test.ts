import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'

let userData: string
vi.mock('electron', () => ({ app: { getPath: () => userData } }))

const { readPrefs, writePrefs } = await import('../../src/main/prefs')
const file = (): string => join(userData, 'prefs.json')

beforeEach(() => {
  userData = mkdtempSync(join(tmpdir(), 'zarubka-prefs-'))
})

test('no file, a broken file or a non-object reads as no choices', () => {
  expect(readPrefs()).toEqual({})
  writeFileSync(file(), '{bad json')
  expect(readPrefs()).toEqual({})
  writeFileSync(file(), 'null')
  expect(readPrefs()).toEqual({})
})

test('writing one choice keeps the others', async () => {
  writeFileSync(file(), '{"globalShortcut":false}')
  await writePrefs({ language: 'en' })
  expect(JSON.parse(readFileSync(file(), 'utf8'))).toEqual({
    globalShortcut: false,
    language: 'en'
  })
  await writePrefs({ globalShortcut: true })
  expect(JSON.parse(readFileSync(file(), 'utf8'))).toEqual({ globalShortcut: true, language: 'en' })
})

test('two choices written at once are both kept', async () => {
  await Promise.all([writePrefs({ language: 'en' }), writePrefs({ globalShortcut: false })])
  expect(readPrefs()).toEqual({ language: 'en', globalShortcut: false })
})

test('a failed write does not block the next one', async () => {
  const dir = userData
  userData = join(dir, 'missing')
  await expect(writePrefs({ language: 'en' })).rejects.toThrow()
  userData = dir
  await writePrefs({ language: 'uk' })
  expect(readPrefs()).toEqual({ language: 'uk' })
})
