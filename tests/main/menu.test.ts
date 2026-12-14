import { afterEach, beforeEach, expect, test, vi } from 'vitest'

type Item = { role?: string; label?: string; type?: string; submenu?: Item[] }
const Menu = {
  buildFromTemplate: vi.fn((template: Item[]) => template),
  setApplicationMenu: vi.fn()
}
vi.mock('electron', () => ({ app: { name: 'Zarubka' }, Menu }))
// the language is switched in memory; prefs.json is not part of these tests
vi.mock('../../src/main/prefs', () => ({ readPrefs: () => ({}), writePrefs: async () => {} }))

const platform = process.platform
const setPlatform = (value: string): void => {
  Object.defineProperty(process, 'platform', { value })
}
const menu = (): Item[] => Menu.setApplicationMenu.mock.lastCall?.[0] as Item[]
const labels = (items: Item[] = menu()): (string | undefined)[] =>
  items.filter((i) => i.type !== 'separator').map((i) => i.label)
const submenu = (role: string): Item[] => menu().find((m) => m.role === role)?.submenu ?? []

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
})
afterEach(() => setPlatform(platform))

test('on macOS the app, edit and window menus speak the interface language', async () => {
  setPlatform('darwin')
  const { installAppMenu } = await import('../../src/main/menu')
  installAppMenu()
  expect(menu().map((m) => m.role)).toEqual(['appMenu', 'editMenu', 'windowMenu'])
  expect(labels()).toEqual(['Zarubka', 'Редагувати', 'Вікно'])
  expect(labels(submenu('appMenu'))).toEqual([
    'Про Zarubka',
    'Служби',
    'Сховати Zarubka',
    'Сховати інші',
    'Показати всі',
    'Завершити Zarubka'
  ])
  expect(labels(submenu('editMenu'))).toEqual([
    'Відмінити',
    'Повторити',
    'Вирізати',
    'Копіювати',
    'Вставити',
    'Вибрати все'
  ])
  expect(labels(submenu('windowMenu'))).toEqual([
    'Згорнути',
    'Масштабувати',
    'Закрити вікно',
    'Усі вікна наперед'
  ])
  // Cmd+W hides the window only through the close role
  expect(submenu('windowMenu').some((i) => i.role === 'close')).toBe(true)
  // no Reload: it drops unsaved text and desyncs the lock screen from main
  expect(JSON.stringify(menu())).not.toMatch(/reload|viewMenu/i)
})

test('a language switch rebuilds the menu in the new language', async () => {
  setPlatform('darwin')
  const { installAppMenu, refreshAppMenu } = await import('../../src/main/menu')
  const { setLanguage } = await import('../../src/main/i18n')
  installAppMenu()
  await setLanguage('en')
  refreshAppMenu()
  expect(labels()).toEqual(['Zarubka', 'Edit', 'Window'])
  expect(labels(submenu('appMenu'))).toEqual([
    'About Zarubka',
    'Services',
    'Hide Zarubka',
    'Hide Others',
    'Show All',
    'Quit Zarubka'
  ])
  expect(labels(submenu('editMenu'))).toEqual([
    'Undo',
    'Redo',
    'Cut',
    'Copy',
    'Paste',
    'Select All'
  ])
  expect(labels(submenu('windowMenu'))).toEqual([
    'Minimize',
    'Zoom',
    'Close Window',
    'Bring All to Front'
  ])
})

test('outside macOS there is no app menu and the window menu can close the window', async () => {
  setPlatform('linux')
  const { installAppMenu } = await import('../../src/main/menu')
  installAppMenu()
  expect(menu().map((m) => m.role)).toEqual(['editMenu', 'windowMenu'])
  expect(labels(submenu('windowMenu'))).toEqual(['Згорнути', 'Закрити вікно'])
})

test('without an installed menu a language switch leaves the default one alone', async () => {
  const { refreshAppMenu } = await import('../../src/main/menu')
  refreshAppMenu()
  expect(Menu.setApplicationMenu).not.toHaveBeenCalled()
})
