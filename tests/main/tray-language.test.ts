import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, test, vi } from 'vitest'

type Handler = (event: unknown, ...args: unknown[]) => unknown
type Item = { label?: string }
const handlers = new Map<string, Handler>()
const userData = mkdtempSync(join(tmpdir(), 'zarubka-tray-language-'))
let menu: Item[] = []

vi.mock('electron', () => ({
  app: { isPackaged: false, getPath: () => userData, getAppPath: () => '/app' },
  ipcMain: { handle: (name: string, fn: Handler) => handlers.set(name, fn) },
  clipboard: { readText: () => '', clear: () => {} },
  Menu: { buildFromTemplate: (items: Item[]) => items },
  nativeImage: { createFromPath: () => ({ setTemplateImage: () => {} }) },
  Tray: class {
    setToolTip(): void {}
    on(): void {}
    setContextMenu(items: Item[]): void {
      menu = items
    }
  }
}))
vi.mock('../../src/main/biometric', () => ({ biometricEnabled: () => false }))

const { registerIpc } = await import('../../src/main/ipc')
const { Session } = await import('../../src/main/session')
const { createTray } = await import('../../src/main/tray')

const mainFrame = { url: pathToFileURL(join(__dirname, '../../src/renderer/index.html')).href }
const webContents = { mainFrame }
const call = (name: string, ...args: unknown[]): Promise<unknown> =>
  Promise.resolve().then(() =>
    (handlers.get(`zarubka:${name}`) as Handler)(
      { sender: webContents, senderFrame: mainFrame },
      ...args
    )
  )
const labels = (): (string | undefined)[] => menu.map((i) => i.label)

test('a language picked on the lock screen carries into the tray after unlocking', async () => {
  const vaultPath = join(userData, 'vault.zrb')
  registerIpc(new Session(vaultPath), vaultPath, () => ({ webContents }) as never, vi.fn(), vi.fn())
  createTray({ show: vi.fn(), openProject: vi.fn(), lock: vi.fn(), quit: vi.fn() })
  await call('setup', 'pass1234')
  await call('lock')
  expect(labels()).toContain('Розблокувати…')

  await call('setLanguage', 'en')
  expect(labels()).toContain('Unlock…')
  await call('unlockWithPassword', 'pass1234')
  expect(labels()).toContain('Show window')
  expect(labels()).not.toContain('Показати вікно')
})
