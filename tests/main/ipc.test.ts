import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { beforeAll, expect, test, vi } from 'vitest'

type Handler = (event: unknown, ...args: unknown[]) => unknown
const handlers = new Map<string, Handler>()

vi.mock('electron', () => ({
  app: { isPackaged: true },
  ipcMain: { handle: (name: string, fn: Handler) => handlers.set(name, fn) }
}))
vi.mock('../../src/main/biometric', () => ({
  biometricEnabled: () => false,
  biometricSupported: async () => false,
  disableBiometric: vi.fn(),
  enableBiometric: vi.fn(),
  unlockDek: vi.fn()
}))
vi.mock('../../src/main/files', () => ({
  clearCopiedRecoveryKey: vi.fn(),
  copyRecoveryKey: vi.fn(),
  exportEncrypted: vi.fn(),
  exportMarkdown: vi.fn(),
  importEncrypted: vi.fn(),
  importTextFiles: vi.fn(),
  importPasswordCsv: vi.fn(),
  importNotesFolder: vi.fn(),
  pickBackupDir: vi.fn(async () => '/Users/me/Backups'),
  pickEncryptedFile: vi.fn(),
  saveRecoveryKeyFile: vi.fn(),
  trashImportedFiles: vi.fn()
}))
const tray = vi.hoisted(() => ({ showTrayProjects: vi.fn(), refreshTray: vi.fn() }))
vi.mock('../../src/main/tray', () => tray)
const menu = vi.hoisted(() => ({ refreshAppMenu: vi.fn() }))
vi.mock('../../src/main/menu', () => menu)
const i18n = vi.hoisted(() => ({ currentLanguage: () => 'uk', setLanguage: vi.fn(async () => {}) }))
vi.mock('../../src/main/i18n', () => i18n)
vi.mock('../../src/main/shortcut', () => ({
  globalShortcutState: vi.fn(),
  setGlobalShortcutEnabled: vi.fn()
}))
const queueBackup = vi.fn(async () => null)
vi.mock('../../src/main/backup', () => ({ queueBackup, backupStatus: () => ({}) }))

const { registerIpc } = await import('../../src/main/ipc')
const { emptyVaultData } = await import('../../src/shared/types')

// ipc.ts resolves the page relative to its own folder, which under vitest is src/main
const APP_URL = pathToFileURL(join(__dirname, '../../src/renderer/index.html')).href
const mainFrame = { url: APP_URL }
const webContents = { mainFrame }
const session = {
  status: vi.fn(async () => 'new'),
  unlockWithPassword: vi.fn(async () => null),
  save: vi.fn(async () => {})
}

beforeAll(() => {
  registerIpc(
    session as never,
    '/tmp/vault.zrb',
    () => ({ webContents }) as never,
    () => {},
    () => {}
  )
})

const call = (name: string, event: unknown, ...args: unknown[]): unknown =>
  (handlers.get(`zarubka:${name}`) as Handler)(event, ...args)
const trusted = { sender: webContents, senderFrame: mainFrame }

test('the app window main frame gets through', async () => {
  expect(await call('status', trusted)).toMatchObject({ vault: 'new' })
})

test('another webContents is refused', () => {
  const other = { mainFrame: { url: APP_URL } }
  expect(() => call('status', { sender: other, senderFrame: other.mainFrame })).toThrow(
    'Untrusted IPC sender'
  )
})

test('an iframe inside the app window is refused', () => {
  const iframe = { url: APP_URL }
  expect(() => call('status', { sender: webContents, senderFrame: iframe })).toThrow('Untrusted')
  expect(() => call('status', { sender: webContents, senderFrame: null })).toThrow('Untrusted')
})

test('a page other than the app renderer is refused', () => {
  try {
    const urls = [
      'file:///etc/evil.html',
      'file://host/etc/x',
      'https://example.com/',
      'about:blank'
    ]
    for (const url of urls) {
      mainFrame.url = url
      expect(() => call('status', trusted)).toThrow('Untrusted IPC sender')
    }
  } finally {
    mainFrame.url = APP_URL
  }
})

test('in development only the dev server origin gets through', async () => {
  const { app } = await import('electron')
  Object.assign(app, { isPackaged: false })
  vi.stubEnv('ELECTRON_RENDERER_URL', 'http://localhost:5173')
  try {
    mainFrame.url = 'http://localhost:5173/#/unlock'
    expect(await call('status', trusted)).toMatchObject({ vault: 'new' })
    for (const url of ['http://localhost:5174/', 'not a url', APP_URL]) {
      mainFrame.url = url
      expect(() => call('status', trusted)).toThrow('Untrusted IPC sender')
    }
  } finally {
    mainFrame.url = APP_URL
    Object.assign(app, { isPackaged: true })
    vi.unstubAllEnvs()
  }
})

test('malformed and oversized arguments never reach the session', () => {
  expect(() => call('unlockWithPassword', trusted, 42)).toThrow('Invalid arguments')
  expect(() => call('unlockWithPassword', trusted)).toThrow('Invalid arguments')
  expect(() => call('unlockWithPassword', trusted, 'a', 'b')).toThrow('Invalid arguments')
  expect(() => call('unlockWithPassword', trusted, 'x'.repeat(5000))).toThrow('Invalid arguments')
  expect(() => call('save', trusted, { projects: 'x' })).toThrow('Invalid arguments')
  expect(() => call('exportEncrypted', trusted, 'n', [{ name: 1 }], {}, 'pw')).toThrow('Invalid')
  expect(() => call('exportEncrypted', trusted, 'n', [], { bad: 'AAAA' }, 'pw')).toThrow('Invalid')
  expect(session.unlockWithPassword).not.toHaveBeenCalled()
  expect(session.save).not.toHaveBeenCalled()
})

test('the renderer cannot point backups at a folder it was not given', async () => {
  const data = emptyVaultData()
  expect(() => call('backupNow', trusted, '/etc')).toThrow('Invalid arguments')
  expect(() => call('backupNow', trusted, '../../somewhere')).toThrow('Invalid arguments')
  expect(() =>
    call('save', trusted, { ...data, settings: { ...data.settings, backupDir: '/etc' } })
  ).toThrow('Invalid arguments')
  expect(queueBackup).not.toHaveBeenCalled()
  // a folder picked in the main-process dialog is accepted
  expect(await call('pickBackupDir', trusted)).toBe('/Users/me/Backups')
  await call('backupNow', trusted, '/Users/me/Backups')
  expect(queueBackup).toHaveBeenCalledWith('/tmp/vault.zrb', '/Users/me/Backups', expect.any(Date))
})

test('a language switch is saved before the tray and app menus are rebuilt in it', async () => {
  await call('setLanguage', trusted, 'en')
  expect(i18n.setLanguage).toHaveBeenCalledWith('en')
  expect(i18n.setLanguage.mock.invocationCallOrder[0]).toBeLessThan(
    tray.refreshTray.mock.invocationCallOrder[0]
  )
  expect(i18n.setLanguage.mock.invocationCallOrder[0]).toBeLessThan(
    menu.refreshAppMenu.mock.invocationCallOrder[0]
  )
})
