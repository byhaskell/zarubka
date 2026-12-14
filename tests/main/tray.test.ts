import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Project } from '../../src/shared/types'

type Item = { label?: string; type?: string; click?: () => void }

class FakeTray {
  static created: FakeTray[] = []
  menu: Item[] = []
  tooltip = ''
  clicks: (() => void)[] = []
  constructor(public icon: { path: string }) {
    FakeTray.created.push(this)
  }
  setImage(icon: { path: string }): void {
    this.icon = icon
  }
  setToolTip(text: string): void {
    this.tooltip = text
  }
  setContextMenu(menu: Item[]): void {
    this.menu = menu
  }
  on(name: string, fn: () => void): void {
    if (name === 'click') this.clicks.push(fn)
  }
}

let packaged = false
vi.mock('electron', () => ({
  app: {
    get isPackaged() {
      return packaged
    },
    getAppPath: () => '/app'
  },
  Menu: { buildFromTemplate: (items: Item[]) => items },
  nativeImage: { createFromPath: (path: string) => ({ path }) },
  Tray: FakeTray
}))

// the language is switched in memory; prefs.json is not part of these tests
vi.mock('../../src/main/prefs', () => ({ readPrefs: () => ({}), writePrefs: async () => {} }))

const platform = process.platform
const setPlatform = (value: string): void => {
  Object.defineProperty(process, 'platform', { value })
}

const actions = {
  show: vi.fn(),
  openProject: vi.fn(),
  capture: vi.fn(),
  lock: vi.fn(),
  quit: vi.fn()
}
const tray = (): FakeTray => FakeTray.created[FakeTray.created.length - 1]
const labels = (): (string | undefined)[] => tray().menu.map((i) => i.label ?? i.type)
const click = (label: string): void =>
  tray()
    .menu.find((i) => i.label === label)
    ?.click?.()

const DATE = '2026-12-01T10:00:00.000Z'
const project = (id: string, name: string, parentId?: string): Project => ({
  id,
  name,
  content: `secret text of ${name}`,
  createdAt: DATE,
  updatedAt: DATE,
  parentId
})

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  FakeTray.created = []
  packaged = false
})
afterEach(() => {
  setPlatform(platform)
  Reflect.deleteProperty(process, 'resourcesPath')
})

test('before the tray exists there is nothing to update', async () => {
  const { showTrayProjects } = await import('../../src/main/tray')
  expect(() => showTrayProjects([project('a', 'A')])).not.toThrow()
  expect(FakeTray.created).toHaveLength(0)
})

test('on macOS the icon is red while locked, green while unlocked, and a click only opens the menu', async () => {
  setPlatform('darwin')
  const { createTray, showTrayProjects } = await import('../../src/main/tray')
  createTray(actions)
  expect(tray().icon.path).toBe(join('/app', 'resources', 'trayLocked.png'))
  showTrayProjects([project('a', 'A')])
  expect(tray().icon.path).toBe(join('/app', 'resources', 'trayUnlocked.png'))
  showTrayProjects(null)
  expect(tray().icon.path).toBe(join('/app', 'resources', 'trayLocked.png'))
  expect(tray().tooltip).toBe('Zarubka')
  expect(tray().clicks).toHaveLength(0)
})

test('elsewhere the packaged icon is used and a click shows the window', async () => {
  setPlatform('linux')
  packaged = true
  Object.defineProperty(process, 'resourcesPath', {
    value: '/opt/zarubka/resources',
    configurable: true
  })
  const { createTray, showTrayProjects } = await import('../../src/main/tray')
  createTray(actions)
  expect(tray().icon.path).toBe(join('/opt/zarubka/resources', 'tray', 'tray.png'))
  showTrayProjects([project('a', 'A')])
  expect(tray().icon.path).toBe(join('/opt/zarubka/resources', 'tray', 'tray.png'))
  tray().clicks[0]()
  expect(actions.show).toHaveBeenCalledOnce()
})

test('while locked the menu only offers to unlock or quit', async () => {
  const { createTray } = await import('../../src/main/tray')
  createTray(actions)
  expect(labels()).toEqual(['Розблокувати…', 'separator', 'Завершити'])
  click('Розблокувати…')
  expect(actions.show).toHaveBeenCalledOnce()
  click('Завершити')
  expect(actions.quit).toHaveBeenCalledOnce()
})

test('while unlocked it lists projects with subprojects indented under their parent', async () => {
  const { createTray, showTrayProjects } = await import('../../src/main/tray')
  createTray(actions)
  showTrayProjects([project('b', 'Beta'), project('a1', 'Child', 'a'), project('a', 'Alpha')])
  expect(labels()).toEqual([
    'Beta',
    'Alpha',
    '   › Child',
    'separator',
    'Швидкий запис…',
    'Показати вікно',
    'Заблокувати',
    'separator',
    'Завершити'
  ])
  click('   › Child')
  expect(actions.openProject).toHaveBeenCalledWith('a1')
  click('Показати вікно')
  expect(actions.show).toHaveBeenCalledOnce()
  click('Заблокувати')
  expect(actions.lock).toHaveBeenCalledOnce()
  click('Швидкий запис…')
  expect(actions.capture).toHaveBeenCalledOnce()
})

test('an empty vault has no stray separator above the window items', async () => {
  const { createTray, showTrayProjects } = await import('../../src/main/tray')
  createTray(actions)
  showTrayProjects([])
  expect(labels()).toEqual([
    'Швидкий запис…',
    'Показати вікно',
    'Заблокувати',
    'separator',
    'Завершити'
  ])
})

test('the menu speaks the interface language and is rebuilt after a switch', async () => {
  const { createTray, refreshTray, showTrayProjects } = await import('../../src/main/tray')
  const { setLanguage } = await import('../../src/main/i18n')
  createTray(actions)
  await setLanguage('en')
  refreshTray()
  expect(labels()).toEqual(['Unlock…', 'separator', 'Quit'])
  showTrayProjects([project('a', 'Alpha'), project('a1', 'Child', 'a')])
  expect(labels()).toEqual([
    'Alpha',
    '   › Child',
    'separator',
    'Quick capture…',
    'Show window',
    'Lock',
    'separator',
    'Quit'
  ])
  await setLanguage('uk')
  refreshTray()
  expect(labels()).toEqual([
    'Alpha',
    '   › Child',
    'separator',
    'Швидкий запис…',
    'Показати вікно',
    'Заблокувати',
    'separator',
    'Завершити'
  ])
  click('   › Child')
  expect(actions.openProject).toHaveBeenCalledWith('a1')
})

test('refreshing before the tray exists does nothing', async () => {
  const { refreshTray } = await import('../../src/main/tray')
  expect(() => refreshTray()).not.toThrow()
})
