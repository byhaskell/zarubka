import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { MAX_CAPTURE_CHARS, type Project } from '../../src/shared/types'

type Handler = (event: unknown, ...args: unknown[]) => unknown
type Listener = () => void
const handlers = new Map<string, Handler>()

// pages.ts resolves pages relative to its own folder, which under vitest is src/main
const PAGE_URL = pathToFileURL(join(__dirname, '../../src/renderer/capture.html')).href

class FakeWindow {
  static created: FakeWindow[] = []
  static others: { isVisible: () => boolean }[] = []
  static getAllWindows = (): { isVisible: () => boolean }[] => [
    ...FakeWindow.created,
    ...FakeWindow.others
  ]
  listeners = new Map<string, Listener>()
  visible = false
  webContents = { mainFrame: { url: PAGE_URL } }
  on = vi.fn((name: string, fn: Listener) => this.listeners.set(name, fn))
  once = this.on
  emit = (name: string): void => this.listeners.get(name)?.()
  show = vi.fn(() => {
    this.visible = true
  })
  hide = vi.fn(() => {
    this.visible = false
  })
  focus = vi.fn()
  isVisible = (): boolean => this.visible
  setContentProtection = vi.fn()
  loadURL = vi.fn()
  loadFile = vi.fn()
  constructor(readonly options: Record<string, unknown>) {
    FakeWindow.created.push(this)
  }
}

let packaged = true
const app = {
  get isPackaged() {
    return packaged
  },
  hide: vi.fn()
}
vi.mock('electron', () => ({
  app,
  BrowserWindow: FakeWindow,
  ipcMain: { handle: (name: string, fn: Handler) => handlers.set(name, fn) }
}))
vi.mock('../../src/main/i18n', () => ({ currentLanguage: () => 'en' }))

const { registerCaptureIpc, showCapture, showCaptureProjects } = await import(
  '../../src/main/capture'
)

const P = (id: string, name: string, extra: Partial<Project> = {}): Project => ({
  id,
  name,
  content: `text of ${name}`,
  createdAt: '',
  updatedAt: '',
  ...extra
})
const PROJECTS = [
  P('app', 'App'),
  P('tpl', 'Server', { template: true }),
  P('site', 'Site'),
  P('design', 'Design', { parentId: 'app' })
]

const onSave = vi.fn()
registerCaptureIpc(onSave)

const win = (): FakeWindow => FakeWindow.created[0]
const trusted = (): unknown => ({
  sender: win().webContents,
  senderFrame: win().webContents.mainFrame
})
const call = (name: string, event: unknown, ...args: unknown[]): unknown =>
  (handlers.get(`capture:${name}`) as Handler)(event, ...args)

const platform = process.platform
beforeEach(() => {
  showCaptureProjects(PROJECTS)
  showCapture(true)
})
afterEach(() => {
  win().emit('closed')
  FakeWindow.created = []
  FakeWindow.others = []
  packaged = true
  vi.unstubAllEnvs()
  Object.defineProperty(process, 'platform', { value: platform })
  onSave.mockClear()
  app.hide.mockClear()
})

test('the window is small, on top, sandboxed, protected and shown once it is ready', () => {
  expect(win().options).toMatchObject({
    show: false,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false }
  })
  expect((win().options.webPreferences as { preload: string }).preload).toMatch(
    /preload[/\\]capture\.js$/
  )
  expect(win().loadFile).toHaveBeenCalledWith(expect.stringMatching(/renderer[/\\]capture\.html$/))
  expect(win().setContentProtection).toHaveBeenCalledWith(true)
  expect(win().show).not.toHaveBeenCalled()
  win().emit('ready-to-show')
  expect(win().visible).toBe(true)

  // shown again: the same window, with the current protection setting
  showCapture(false)
  expect(FakeWindow.created).toHaveLength(1)
  expect(win().setContentProtection).toHaveBeenLastCalledWith(false)
  expect(win().focus).toHaveBeenCalled()
})

test('in development the page comes from the dev server', () => {
  win().emit('closed')
  FakeWindow.created = []
  packaged = false
  vi.stubEnv('ELECTRON_RENDERER_URL', 'http://localhost:5173')
  showCapture(true)
  expect(win().loadURL).toHaveBeenCalledWith('http://localhost:5173/capture.html')
})

test('the window gets project names without text or templates, the last one used first', async () => {
  expect(call('projects', trusted())).toEqual({
    language: 'en',
    projects: [
      { id: 'app', label: 'App' },
      { id: 'design', label: 'App › Design' },
      { id: 'site', label: 'Site' }
    ]
  })
  await call('save', trusted(), 'site', '  buy a domain  ')
  expect(onSave).toHaveBeenCalledExactlyOnceWith('site', 'buy a domain')
  expect((call('projects', trusted()) as { projects: { id: string }[] }).projects[0].id).toBe(
    'site'
  )
})

test('saving hides the window; on a Mac with nothing else shown the app steps aside', async () => {
  Object.defineProperty(process, 'platform', { value: 'darwin' })
  win().emit('ready-to-show')
  FakeWindow.others = [{ isVisible: () => true }]
  await call('save', trusted(), 'app', 'x')
  expect(win().visible).toBe(false)
  expect(app.hide).not.toHaveBeenCalled()

  showCapture(true)
  FakeWindow.others = []
  call('close', trusted())
  expect(win().visible).toBe(false)
  expect(app.hide).toHaveBeenCalledOnce()
})

test('clicking away hides the window, but not the app on Windows', () => {
  Object.defineProperty(process, 'platform', { value: 'win32' })
  win().emit('ready-to-show')
  win().emit('blur')
  expect(win().visible).toBe(false)
  win().emit('blur')
  expect(app.hide).not.toHaveBeenCalled()
})

test('locking forgets the projects and hides the window', () => {
  win().emit('ready-to-show')
  showCaptureProjects(null)
  expect(win().visible).toBe(false)
  expect(call('projects', trusted())).toEqual({ language: 'en', projects: [] })
  expect(() => call('save', trusted(), 'app', 'x')).toThrow('Invalid arguments for save')
})

test('only the capture page of the capture window may call, with valid arguments', () => {
  const page = win().webContents
  expect(() => call('projects', { sender: {}, senderFrame: page.mainFrame })).toThrow('Untrusted')
  expect(() => call('projects', { sender: page, senderFrame: { url: PAGE_URL } })).toThrow(
    'Untrusted'
  )
  page.mainFrame.url = PAGE_URL.replace('capture.html', 'index.html')
  expect(() => call('projects', trusted())).toThrow('Untrusted')
  page.mainFrame.url = PAGE_URL

  for (const args of [
    ['gone', 'x'],
    ['app', '   '],
    ['app', 'x'.repeat(MAX_CAPTURE_CHARS + 1)],
    ['app', 7],
    ['app']
  ])
    expect(() => call('save', trusted(), ...args)).toThrow('Invalid arguments for save')
  expect(() => call('close', trusted(), 'x')).toThrow('Invalid arguments for close')
  expect(onSave).not.toHaveBeenCalled()

  win().emit('closed')
  expect(() => call('close', trusted())).toThrow('Untrusted')
})
