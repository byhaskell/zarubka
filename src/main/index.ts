import { app, BrowserWindow, Menu, powerMonitor } from 'electron'
import { join } from 'path'
import { clearCopiedRecoveryKey, hasCopiedRecoveryKey } from './files'
import { registerIpc } from './ipc'
import { Session } from './session'

let mainWindow: BrowserWindow | null = null
let session: Session
let quitting = false

function createWindow(): void {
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

  // let the renderer flush unsaved text before the key is wiped
  mainWindow.on('close', (event) => {
    if (quitting || !session.isUnlocked()) return
    event.preventDefault()
    quitting = true
    requestLock()
    setTimeout(async () => {
      await session.settle()
      session.lock()
      app.quit()
    }, 3000)
  })

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function requestLock(): void {
  if (session.isUnlocked()) mainWindow?.webContents.send('zarubka:lock-request')
}

// two processes writing one vault.zrb would corrupt it
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.on('web-contents-created', (_, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
    contents.on('will-navigate', (event) => event.preventDefault())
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
    session = new Session(vaultPath)
    registerIpc(
      session,
      vaultPath,
      () => mainWindow!,
      () => {
        if (quitting) app.quit()
      }
    )
    powerMonitor.on('lock-screen', requestLock)
    powerMonitor.on('suspend', requestLock)

    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => app.quit())

  // the 60 s clipboard timer dies with the app, so clear the key on the way out
  app.on('will-quit', (event) => {
    if (!hasCopiedRecoveryKey()) return
    event.preventDefault()
    clearCopiedRecoveryKey().finally(() => app.quit())
  })
}
