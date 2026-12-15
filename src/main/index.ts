import { app, BrowserWindow, powerMonitor } from 'electron'
import { chmodSync } from 'node:fs'
import { join } from 'node:path'
import { clearCopiedRecoveryKey, hasCopiedRecoveryKey } from './files'
import { showTrayProjects } from './tray'
import { registerIpc } from './ipc'
import { removeStaleTemps } from './vault/file'
import { Session } from './session'
import type { LockReason } from '../shared/types'
import { createTray } from './tray'
import { initGlobalShortcut } from './shortcut'
import { startedHidden } from './autostart'
import { initLanguage } from './i18n'
import { installAppMenu } from './menu'
import { createLockRequester } from './autoLock'
import { registerCaptureIpc, showCapture, showCaptureProjects } from './capture'
import { remindIfDue, storeReminderDates } from './reminders'

let mainWindow: BrowserWindow | null = null
let session: Session
let quitting = false
let autoLockMinutes: number | null = null
let contentProtection = true

function createWindow(showWhenReady = true): BrowserWindow {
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

  mainWindow.setContentProtection(contentProtection)
  if (showWhenReady) mainWindow.on('ready-to-show', () => mainWindow?.show())
  else app.dock?.hide()
  mainWindow.on('closed', () => (mainWindow = null))

  // closing only hides: the app keeps living in the tray until the user quits
  mainWindow.on('close', (event) => {
    // while quitting, the window may only go once the session is saved and locked
    if (quitting && !session.isUnlocked()) return
    event.preventDefault()
    if (!quitting) hideWindow()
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
  mainWindow?.webContents.send('zarubka:lock-request', reason)
}

const IDLE_CHECK_MS = 60_000
const FORCE_LOCK_AFTER_MS = 15_000

const lockSoon = createLockRequester({
  isUnlocked: () => session.isUnlocked(),
  askRenderer: requestLock,
  forceLock: () => {
    session.lock()
    showTrayProjects(null)
    showCaptureProjects(null)
    clearCopiedRecoveryKey()
  },
  graceMs: FORCE_LOCK_AFTER_MS
})

// backstop for the renderer's own idle timer, which a hung renderer never fires
function lockIfSystemIdle(): void {
  if (autoLockMinutes === null) return
  if (powerMonitor.getSystemIdleTime() >= autoLockMinutes * 60) lockSoon('user')
}

// while hidden the app lives in the menu bar only: no Dock icon to quit from. Not on the
// window's 'hide' event: that also fires on minimize, which left no way back to the window
function hideWindow(): void {
  mainWindow?.hide()
  app.dock?.hide()
}

function showWindow(): BrowserWindow {
  app.dock?.show()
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
    initLanguage()
    if (app.isPackaged) installAppMenu()
    const dataDir = app.getPath('userData')
    // holds the vault and the Touch ID key: no other user needs to even list it
    if (process.platform !== 'win32') chmodSync(dataDir, 0o700)
    const vaultPath = join(dataDir, 'vault.zrb')
    // the leftovers are encrypted, so failing to delete them must not block start-up
    removeStaleTemps(vaultPath).catch((err) => console.error('Stale temp cleanup failed:', err))
    session = new Session(vaultPath)
    registerIpc(
      session,
      vaultPath,
      appWindow,
      () => {
        showCaptureProjects(null)
        if (quitting) app.quit()
      },
      (data) => {
        autoLockMinutes = data.settings.autoLockMinutes
        contentProtection = data.settings.contentProtection !== false
        mainWindow?.setContentProtection(contentProtection)
        showCaptureProjects(data.projects)
        storeReminderDates(data.projects)
      }
    )
    // the main window owns the vault data: it adds the line and saves it with everything else
    registerCaptureIpc((id, text) => mainWindow?.webContents.send('zarubka:capture', id, text))
    const capture = (): void => {
      if (session.isUnlocked()) showCapture(contentProtection)
      else showWindow()
    }
    setInterval(lockIfSystemIdle, IDLE_CHECK_MS)
    const openTasks = (): void => showWindow().webContents.send('zarubka:open-tasks')
    const remind = (): void => remindIfDue(new Date(), openTasks)
    // a minute check survives sleep and a new day, where one long timer would not
    setInterval(remind, IDLE_CHECK_MS)
    powerMonitor.on('lock-screen', () => lockSoon('system'))
    powerMonitor.on('suspend', () => lockSoon('system'))
    // Touch ID can only be asked once the Mac itself is unlocked again
    const systemUnlocked = (): void => mainWindow?.webContents.send('zarubka:system-unlocked')
    powerMonitor.on('unlock-screen', systemUnlocked)
    powerMonitor.on('resume', systemUnlocked)

    createWindow(!startedHidden())
    createTray({
      show: showWindow,
      openProject: (id) => {
        showWindow().webContents.send('zarubka:open-project', id)
      },
      capture,
      lock: () => lockSoon('user'),
      quit: () => app.quit()
    })
    app.on('activate', showWindow)
    remind()
    initGlobalShortcut(() => {
      if (mainWindow?.isVisible() && mainWindow.isFocused()) hideWindow()
      else showWindow()
    }, capture)
  })

  // the 60 s clipboard timer dies with the app, so clear the key on the way out
  app.on('will-quit', (event) => {
    if (!hasCopiedRecoveryKey()) return
    event.preventDefault()
    clearCopiedRecoveryKey().finally(() => app.quit())
  })
}
