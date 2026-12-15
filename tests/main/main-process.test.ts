import { chmodSync, mkdirSync, mkdtempSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { Session } from '../../src/main/session'
import type { LockReason, VaultData } from '../../src/shared/types'

type Listener = (...args: unknown[]) => unknown
type Emitter = {
  listeners: Map<string, Listener[]>
  emit: (name: string, ...args: unknown[]) => unknown
}

const emitter = (): Emitter & { on: (name: string, fn: Listener) => void } => {
  const listeners = new Map<string, Listener[]>()
  return {
    listeners,
    on: vi.fn((name: string, fn: Listener) => {
      listeners.set(name, [...(listeners.get(name) ?? []), fn])
    }),
    emit: (name, ...args) => {
      let result: unknown
      for (const fn of listeners.get(name) ?? []) result = fn(...args)
      return result
    }
  }
}

class FakeWindow {
  static created: FakeWindow[] = []
  events = emitter()
  on = this.events.on
  webContents = { send: vi.fn() }
  minimized = false
  visible = false
  focused = false
  setContentProtection = vi.fn()
  loadURL = vi.fn()
  loadFile = vi.fn()
  show = vi.fn(() => {
    this.visible = true
  })
  hide = vi.fn(() => {
    this.visible = false
  })
  focus = vi.fn(() => {
    this.focused = true
  })
  restore = vi.fn(() => {
    this.minimized = false
  })
  isMinimized = (): boolean => this.minimized
  isVisible = (): boolean => this.visible
  isFocused = (): boolean => this.focused
  constructor(readonly options: Record<string, unknown>) {
    FakeWindow.created.push(this)
  }
}

let userData: string
let singleInstance: boolean
let packaged: boolean
let idleSeconds: number
let clipboardText: string
let appEvents: ReturnType<typeof emitter>
let powerEvents: ReturnType<typeof emitter>
let dock: { hide: ReturnType<typeof vi.fn>; show: ReturnType<typeof vi.fn> } | undefined

const app = {
  get dock() {
    return dock
  },
  get isPackaged() {
    return packaged
  },
  requestSingleInstanceLock: () => singleInstance,
  quit: vi.fn(),
  on: (name: string, fn: Listener) => appEvents.on(name, fn),
  whenReady: vi.fn(() => Promise.resolve()),
  getPath: () => userData
}
const Menu = {
  buildFromTemplate: vi.fn((template: unknown) => template),
  setApplicationMenu: vi.fn()
}

vi.mock('electron', () => ({
  app,
  BrowserWindow: FakeWindow,
  Menu,
  powerMonitor: {
    on: (name: string, fn: Listener) => powerEvents.on(name, fn),
    getSystemIdleTime: () => idleSeconds
  },
  ClipboardItem: class {
    constructor(readonly items: Record<string, string>) {}
  },
  clipboard: {
    write: async ([item]: { items: Record<string, string> }[]) => {
      clipboardText = item.items['text/plain']
    },
    readText: async () => clipboardText,
    clear: () => {
      clipboardText = ''
    }
  }
}))

type TrayActions = {
  show(): void
  openProject(id: string): void
  capture(): void
  lock(): void
  quit(): void
}
const tray = { createTray: vi.fn((_actions: TrayActions) => {}), showTrayProjects: vi.fn() }
vi.mock('../../src/main/tray', () => tray)
const shortcut = { initGlobalShortcut: vi.fn((_toggle: () => void, _capture: () => void) => {}) }
vi.mock('../../src/main/shortcut', () => shortcut)
const capture = {
  registerCaptureIpc: vi.fn((_onSave: (id: string, text: string) => void) => {}),
  showCapture: vi.fn(),
  showCaptureProjects: vi.fn()
}
vi.mock('../../src/main/capture', () => capture)
const i18n = { initLanguage: vi.fn(), currentLanguage: () => 'uk' }
const autostart = { startedHidden: vi.fn(() => false) }
vi.mock('../../src/main/autostart', () => autostart)
const reminders = {
  remindIfDue: vi.fn((_now: Date, _onClick: () => void) => {}),
  storeReminderDates: vi.fn()
}
vi.mock('../../src/main/reminders', () => reminders)
vi.mock('../../src/main/i18n', () => i18n)
const appMenu = { installAppMenu: vi.fn() }
vi.mock('../../src/main/menu', () => appMenu)
type RegisterArgs = [Session, string, () => FakeWindow, () => void, (data: VaultData) => void]
const ipc = { registerIpc: vi.fn((..._args: RegisterArgs) => {}) }
vi.mock('../../src/main/ipc', () => ipc)

const flush = (): Promise<void> => new Promise((resolve) => setImmediate(resolve))

async function start(): Promise<void> {
  await import('../../src/main/index')
  await flush()
}

const win = (): FakeWindow => FakeWindow.created[FakeWindow.created.length - 1]
const registered = (): RegisterArgs => ipc.registerIpc.mock.calls[0]
const session = (): Session => registered()[0]
const trayActions = (): TrayActions => tray.createTray.mock.calls[0][0]
const event = (): { preventDefault: ReturnType<typeof vi.fn> } => ({ preventDefault: vi.fn() })
const lockRequests = (): LockReason[] =>
  win()
    .webContents.send.mock.calls.filter(([channel]) => channel === 'zarubka:lock-request')
    .map(([, reason]) => reason as LockReason)

async function unlock(): Promise<void> {
  await session().setup('pass1234')
}

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  FakeWindow.created = []
  userData = mkdtempSync(join(tmpdir(), 'zarubka-main-'))
  singleInstance = true
  packaged = true
  idleSeconds = 0
  clipboardText = ''
  appEvents = emitter()
  powerEvents = emitter()
  dock = undefined
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

test('a second instance quits at once and touches nothing', async () => {
  singleInstance = false
  await start()
  expect(app.quit).toHaveBeenCalledOnce()
  expect(appEvents.on).not.toHaveBeenCalled()
  expect(app.whenReady).not.toHaveBeenCalled()
})

describe('start-up', () => {
  test('the packaged window is sandboxed, isolated, hidden from capture and loads the built page', async () => {
    await start()
    expect(FakeWindow.created).toHaveLength(1)
    expect(win().options).toMatchObject({
      show: false,
      webPreferences: {
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        devTools: false,
        partition: 'zarubka'
      }
    })
    expect(win().setContentProtection).toHaveBeenCalledWith(true)
    expect(win().loadFile).toHaveBeenCalledWith(expect.stringMatching(/renderer[\\/]index\.html$/))
    expect(win().loadURL).not.toHaveBeenCalled()
    expect(appMenu.installAppMenu).toHaveBeenCalledOnce()
    // the menu is labelled, so the language is known first
    expect(i18n.initLanguage.mock.invocationCallOrder[0]).toBeLessThan(
      appMenu.installAppMenu.mock.invocationCallOrder[0]
    )
    expect(registered()[1]).toBe(join(userData, 'vault.zrb'))
    expect(tray.createTray).toHaveBeenCalledOnce()
    // the tray and the window show text, so the language is known before either exists
    expect(i18n.initLanguage.mock.invocationCallOrder[0]).toBeLessThan(
      tray.createTray.mock.invocationCallOrder[0]
    )
    expect(shortcut.initGlobalShortcut).toHaveBeenCalledOnce()
    win().events.emit('ready-to-show')
    expect(win().show).toHaveBeenCalled()
  })

  test('started at login, the app waits in the tray: no window until it is asked for', async () => {
    autostart.startedHidden.mockReturnValueOnce(true)
    await start()
    win().events.emit('ready-to-show')
    expect(win().show).not.toHaveBeenCalled()
    trayActions().show()
    expect(win().show).toHaveBeenCalledOnce()
  })

  test.skipIf(process.platform === 'win32')(
    'the data folder is closed to other users',
    async () => {
      await start()
      expect(statSync(userData).mode & 0o777).toBe(0o700)
    }
  )

  test('temp files a crash left next to the vault are removed', async () => {
    const leftover = join(userData, 'vault.zrb.0123456789ab.tmp')
    writeFileSync(leftover, 'x')
    await start()
    await vi.waitFor(() => expect(() => statSync(leftover)).toThrow('ENOENT'))
  })

  test('in development the dev server is loaded, with devtools and the default menu', async () => {
    packaged = false
    vi.stubEnv('ELECTRON_RENDERER_URL', 'http://localhost:5173')
    await start()
    expect(win().loadURL).toHaveBeenCalledWith('http://localhost:5173')
    expect(win().options).toMatchObject({ webPreferences: { devTools: true } })
    expect(appMenu.installAppMenu).not.toHaveBeenCalled()
  })
})

describe('start-up per system', () => {
  const platform = process.platform
  const setPlatform = (value: string): void => {
    Object.defineProperty(process, 'platform', { value })
  }
  afterEach(() => setPlatform(platform))

  // a real Windows reports no POSIX modes, so only a simulated one can show them unchanged
  test.skipIf(process.platform === 'win32')(
    'on Windows the data folder permissions are left alone',
    async () => {
      chmodSync(userData, 0o755)
      setPlatform('win32')
      await start()
      expect(statSync(userData).mode & 0o777).toBe(0o755)
    }
  )
})

test('a temp file that cannot be removed is logged and does not stop start-up', async () => {
  mkdirSync(join(userData, 'vault.zrb.0123456789ab.tmp'))
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  await start()
  await vi.waitFor(() =>
    expect(error).toHaveBeenCalledWith('Stale temp cleanup failed:', expect.any(Error))
  )
  expect(tray.createTray).toHaveBeenCalledOnce()
  error.mockRestore()
})

describe('window', () => {
  test('closing only hides the window', async () => {
    await start()
    const e = event()
    win().events.emit('close', e)
    expect(e.preventDefault).toHaveBeenCalled()
    expect(win().hide).toHaveBeenCalled()
  })

  test('after the window is gone, a second launch or activate makes a new one', async () => {
    await start()
    win().events.emit('closed')
    appEvents.emit('second-instance')
    expect(FakeWindow.created).toHaveLength(2)
    expect(win().show).toHaveBeenCalled()
    expect(win().focus).toHaveBeenCalled()
    win().minimized = true
    appEvents.emit('activate')
    expect(win().restore).toHaveBeenCalled()
    expect(FakeWindow.created).toHaveLength(2)
  })

  test('on macOS the Dock icon is there only while the window is shown', async () => {
    dock = { hide: vi.fn(), show: vi.fn(async () => {}) }
    await start()
    expect(dock.hide).not.toHaveBeenCalled()
    win().events.emit('close', event())
    expect(dock.hide).toHaveBeenCalledOnce()
    trayActions().show()
    expect(dock.show).toHaveBeenCalledOnce()
    const toggle = shortcut.initGlobalShortcut.mock.calls[0][0]
    win().focused = true
    toggle()
    expect(dock.hide).toHaveBeenCalledTimes(2)
  })

  test('a minimized window keeps its Dock icon, though Electron reports it as hidden', async () => {
    dock = { hide: vi.fn(), show: vi.fn(async () => {}) }
    await start()
    win().events.emit('minimize')
    win().events.emit('hide')
    expect(dock.hide).not.toHaveBeenCalled()
  })

  test('started at login on macOS, the app is in the menu bar only', async () => {
    dock = { hide: vi.fn(), show: vi.fn(async () => {}) }
    autostart.startedHidden.mockReturnValueOnce(true)
    await start()
    expect(dock.hide).toHaveBeenCalledOnce()
  })

  test('elsewhere there is no Dock and hiding or showing the window still works', async () => {
    await start()
    win().events.emit('close', event())
    expect(win().hide).toHaveBeenCalledOnce()
    trayActions().show()
    expect(win().show).toHaveBeenCalledOnce()
  })

  test('the global shortcut hides a focused window and shows it otherwise', async () => {
    await start()
    const toggle = shortcut.initGlobalShortcut.mock.calls[0][0]
    toggle()
    expect(win().show).toHaveBeenCalledOnce()
    toggle()
    expect(win().hide).toHaveBeenCalledOnce()
  })

  test('vault settings switch screen-capture protection', async () => {
    await start()
    const onVaultData = registered()[4]
    const data = (contentProtection?: boolean): VaultData => ({
      projects: [],
      tags: [],
      settings: { autoLockMinutes: 5, contentProtection }
    })
    onVaultData(data(false))
    expect(win().setContentProtection).toHaveBeenLastCalledWith(false)
    onVaultData(data(undefined))
    expect(win().setContentProtection).toHaveBeenLastCalledWith(true)
    // a window made later starts with the current setting
    onVaultData(data(false))
    win().events.emit('closed')
    registered()[2]()
    expect(win().setContentProtection).toHaveBeenCalledWith(false)
  })
})

describe('reminders', () => {
  test('checked at start and every minute; a click opens the tasks in the window', async () => {
    await start()
    expect(reminders.remindIfDue).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(reminders.remindIfDue).toHaveBeenCalledTimes(2)
    const [now, open] = reminders.remindIfDue.mock.calls[0]
    expect(now).toBeInstanceOf(Date)
    open()
    expect(win().show).toHaveBeenCalled()
    expect(win().webContents.send).toHaveBeenCalledWith('zarubka:open-tasks')
  })

  test('every unlock and save hands the projects over for their dates', async () => {
    await start()
    const projects = [{ id: 'p', name: 'P', content: '', createdAt: '', updatedAt: '' }]
    registered()[4]({ projects, tags: [], settings: { autoLockMinutes: 5 } })
    expect(reminders.storeReminderDates).toHaveBeenCalledWith(projects)
  })
})

describe('quick capture', () => {
  test('the shortcut and the tray open it while unlocked, and the window to unlock otherwise', async () => {
    await start()
    const open = shortcut.initGlobalShortcut.mock.calls[0][1]
    open()
    expect(capture.showCapture).not.toHaveBeenCalled()
    expect(win().show).toHaveBeenCalledOnce()
    await unlock()
    open()
    trayActions().capture()
    expect(capture.showCapture.mock.calls).toEqual([[true], [true]])
    registered()[4]({
      projects: [],
      tags: [],
      settings: { autoLockMinutes: 5, contentProtection: false }
    })
    open()
    expect(capture.showCapture).toHaveBeenLastCalledWith(false)
  })

  test('a captured line goes to the main window, which adds and saves it', async () => {
    await start()
    const onSave = capture.registerCaptureIpc.mock.calls[0][0]
    onSave('p1', 'buy a domain')
    expect(win().webContents.send).toHaveBeenCalledWith('zarubka:capture', 'p1', 'buy a domain')
    win().events.emit('closed')
    expect(() => onSave('p1', 'x')).not.toThrow()
  })

  test('it learns the project names with every save and forgets them on every lock', async () => {
    await start()
    const data: VaultData = { projects: [], tags: [], settings: { autoLockMinutes: 5 } }
    registered()[4](data)
    expect(capture.showCaptureProjects).toHaveBeenLastCalledWith(data.projects)
    registered()[3]()
    expect(capture.showCaptureProjects).toHaveBeenLastCalledWith(null)
    capture.showCaptureProjects.mockClear()
    await unlock()
    powerEvents.emit('lock-screen')
    await vi.advanceTimersByTimeAsync(15_000)
    expect(capture.showCaptureProjects).toHaveBeenLastCalledWith(null)
  })
})

describe('web contents hardening', () => {
  test('new windows, navigation, webviews and permissions are all refused', async () => {
    await start()
    const contents = {
      ...emitter(),
      setWindowOpenHandler: vi.fn(),
      session: { setPermissionRequestHandler: vi.fn(), setPermissionCheckHandler: vi.fn() }
    }
    appEvents.emit('web-contents-created', {}, contents)
    expect(contents.setWindowOpenHandler.mock.calls[0][0]()).toEqual({ action: 'deny' })
    for (const name of ['will-navigate', 'will-redirect', 'will-attach-webview']) {
      const e = event()
      contents.emit(name, e)
      expect(e.preventDefault).toHaveBeenCalled()
    }
    const callback = vi.fn()
    contents.session.setPermissionRequestHandler.mock.calls[0][0]({}, 'media', callback)
    expect(callback).toHaveBeenCalledWith(false)
    expect(contents.session.setPermissionCheckHandler.mock.calls[0][0]()).toBe(false)
  })
})

describe('quitting', () => {
  test('while locked the app quits straight away and the window may close', async () => {
    await start()
    const quit = event()
    appEvents.emit('before-quit', quit)
    expect(quit.preventDefault).not.toHaveBeenCalled()
    const close = event()
    win().events.emit('close', close)
    expect(close.preventDefault).not.toHaveBeenCalled()
  })

  test('while unlocked the renderer gets to save first, then main locks and quits', async () => {
    await start()
    await unlock()
    const onLocked = registered()[3]
    onLocked()
    expect(app.quit).not.toHaveBeenCalled()

    const first = event()
    appEvents.emit('before-quit', first)
    expect(first.preventDefault).toHaveBeenCalled()
    expect(lockRequests()).toEqual(['quit'])
    // a repeated Cmd+Q is held back too and asks nothing new
    const second = event()
    appEvents.emit('before-quit', second)
    expect(second.preventDefault).toHaveBeenCalled()
    expect(lockRequests()).toEqual(['quit'])
    // the window stays (and stays visible) until the session is locked
    const close = event()
    win().events.emit('close', close)
    expect(close.preventDefault).toHaveBeenCalled()
    expect(win().hide).not.toHaveBeenCalled()

    // the renderer finished its own lock: quit right away
    onLocked()
    expect(app.quit).toHaveBeenCalledOnce()

    await vi.advanceTimersByTimeAsync(3000)
    await vi.waitFor(() => expect(app.quit).toHaveBeenCalledTimes(2))
    expect(session().isUnlocked()).toBe(false)
  })

  test('a copied recovery key is cleared from the clipboard before the app exits', async () => {
    await start()
    const plain = event()
    appEvents.emit('will-quit', plain)
    expect(plain.preventDefault).not.toHaveBeenCalled()

    const files = await import('../../src/main/files')
    await files.copyRecoveryKey('RK-secret')
    const e = event()
    appEvents.emit('will-quit', e)
    expect(e.preventDefault).toHaveBeenCalled()
    await vi.waitFor(() => expect(app.quit).toHaveBeenCalledOnce())
    expect(clipboardText).toBe('')
  })
})

describe('automatic locking', () => {
  test('screen lock and sleep ask the renderer to lock, and main locks if it does not', async () => {
    await start()
    powerEvents.emit('lock-screen')
    expect(lockRequests()).toEqual([])
    await unlock()
    powerEvents.emit('lock-screen')
    powerEvents.emit('suspend')
    expect(lockRequests()).toEqual(['system', 'system'])
    await vi.advanceTimersByTimeAsync(15_000)
    expect(session().isUnlocked()).toBe(false)
    expect(tray.showTrayProjects).toHaveBeenCalledWith(null)
  })

  test('the forced lock also clears a copied recovery key', async () => {
    await start()
    await unlock()
    const files = await import('../../src/main/files')
    await files.copyRecoveryKey('RK-secret')
    powerEvents.emit('suspend')
    await vi.advanceTimersByTimeAsync(15_000)
    await vi.waitFor(() => expect(clipboardText).toBe(''))
  })

  test('the Mac being unlocked or woken is passed on for Touch ID', async () => {
    await start()
    powerEvents.emit('unlock-screen')
    powerEvents.emit('resume')
    expect(win().webContents.send.mock.calls).toEqual([
      ['zarubka:system-unlocked'],
      ['zarubka:system-unlocked']
    ])
  })

  test('the idle backstop locks only once the vault set a timeout and the system is idle', async () => {
    await start()
    await unlock()
    idleSeconds = 3600
    await vi.advanceTimersByTimeAsync(60_000)
    expect(lockRequests()).toEqual([])

    registered()[4]({ projects: [], tags: [], settings: { autoLockMinutes: 5 } })
    idleSeconds = 4 * 60
    await vi.advanceTimersByTimeAsync(60_000)
    expect(lockRequests()).toEqual([])
    idleSeconds = 5 * 60
    await vi.advanceTimersByTimeAsync(60_000)
    expect(lockRequests()).toEqual(['user'])
  })
})

describe('tray', () => {
  test('menu actions show the window, open a project, lock and quit', async () => {
    await start()
    const actions = trayActions()
    actions.show()
    expect(win().show).toHaveBeenCalled()
    actions.openProject('p1')
    expect(win().webContents.send).toHaveBeenCalledWith('zarubka:open-project', 'p1')
    actions.lock()
    expect(lockRequests()).toEqual([])
    await unlock()
    actions.lock()
    expect(lockRequests()).toEqual(['user'])
    actions.quit()
    expect(app.quit).toHaveBeenCalledOnce()
  })
})
