import { app, BrowserWindow, Menu, powerMonitor } from 'electron'
import { join } from 'node:path'
import { clearCopiedRecoveryKey, hasCopiedRecoveryKey } from './files'
import { showTrayProjects } from './tray'
import { registerIpc } from './ipc'
import { removeStaleTemps } from './vault/file'
import { Session } from './session'
import type { LockReason } from '../shared/types'
import { createTray } from './tray'
import { initGlobalShortcut } from './shortcut'

let mainWindow: BrowserWindow | null = null
let session: Session
let quitting = false
let autoLockMinutes: number | null = null

function createWindow(): BrowserWindow {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 750,
    show: false,
    title: 'Zarubka',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      devTools: !app.isPackaged,
      // no "persist:" prefix: Chromium storage stays in memory, nothing hits disk
      partition: 'zarubka'
    }
  })

  mainWindow.on('ready-to-show', () => mainWindow?.show())
  mainWindow.on('closed', () => (mainWindow = null))

  // closing only hides: the app keeps living in the tray until the user quits
  mainWindow.on('close', (event) => {
    // while quitting, the window may only go once the session is saved and locked
    if (quitting && !session.isUnlocked()) return
    event.preventDefault()
    if (!quitting) mainWindow?.hide()
  })

  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
  return mainWindow
}

const appWindow = (): BrowserWindow => mainWindow ?? createWindow()

function requestLock(reason: LockReason = 'user'): void {
  if (session.isUnlocked()) mainWindow?.webContents.send('zarubka:lock-request', reason)
}

// backstop for the renderer's idle timer: a hung or hijacked renderer must not keep the key alive
const IDLE_CHECK_MS = 60_000
const FORCE_LOCK_AFTER_MS = 15_000

function lockIfSystemIdle(): void {
  if (!session.isUnlocked() || autoLockMinutes === null) return
  if (powerMonitor.getSystemIdleTime() < autoLockMinutes * 60) return
  requestLock('user')
  setTimeout(() => {
    if (!session.isUnlocked()) return
    session.lock()
    showTrayProjects(null)
    clearCopiedRecoveryKey()
  }, FORCE_LOCK_AFTER_MS)
}

function showWindow(): BrowserWindow {
  const win = appWindow()
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
  return win
}

// two processes writing one vault.zrb would corrupt it
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', showWindow)

  // let the renderer flush unsaved text before the key is wiped, then quit for real
  app.on('before-quit', (event) => {
    if (!session?.isUnlocked() || !mainWindow) {
      quitting = true
      return
    }
    // a repeated Cmd+Q must not skip the save that the first one started
    event.preventDefault()
    if (quitting) return
    quitting = true
    requestLock('quit')
    setTimeout(async () => {
      await session.settle()
      session.lock()
      app.quit()
    }, 3000)
  })

  app.on('web-contents-created', (_, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
    contents.on('will-navigate', (event) => event.preventDefault())
    contents.on('will-redirect', (event) => event.preventDefault())
    contents.on('will-attach-webview', (event) => event.preventDefault())
    contents.session.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
    contents.session.setPermissionCheckHandler(() => false)
  })

  app.whenReady().then(() => {
    // the default menu has Reload, which drops unsaved text and desyncs the lock screen from main
    if (app.isPackaged)
      Menu.setApplicationMenu(
        Menu.buildFromTemplate([
          ...(process.platform === 'darwin' ? [{ role: 'appMenu' as const }] : []),
          { role: 'editMenu' },
          { role: 'windowMenu' }
        ])
      )
    const vaultPath = join(app.getPath('userData'), 'vault.zrb')
    // best effort: the leftovers are encrypted, failing to delete them must not block start-up
    removeStaleTemps(vaultPath).catch(() => {})
    session = new Session(vaultPath)
    registerIpc(
      session,
      vaultPath,
      appWindow,
      () => {
        if (quitting) app.quit()
      },
      (data) => (autoLockMinutes = data.settings.autoLockMinutes)
    )
    setInterval(lockIfSystemIdle, IDLE_CHECK_MS)
    powerMonitor.on('lock-screen', () => requestLock('system'))
    powerMonitor.on('suspend', () => requestLock('system'))
    // Touch ID can only be asked once the Mac itself is unlocked again
    const systemUnlocked = (): void => mainWindow?.webContents.send('zarubka:system-unlocked')
    powerMonitor.on('unlock-screen', systemUnlocked)
    powerMonitor.on('resume', systemUnlocked)

    createWindow()
    createTray({
      show: showWindow,
      openProject: (id) => {
        showWindow().webContents.send('zarubka:open-project', id)
      },
      lock: () => requestLock('user'),
      quit: () => app.quit()
    })
    app.on('activate', showWindow)
    initGlobalShortcut(() => {
      if (mainWindow?.isVisible() && mainWindow.isFocused()) mainWindow.hide()
      else showWindow()
    })
  })

  // the 60 s clipboard timer dies with the app, so clear the key on the way out
  app.on('will-quit', (event) => {
    if (!hasCopiedRecoveryKey()) return
    event.preventDefault()
    clearCopiedRecoveryKey().finally(() => app.quit())
  })
}
