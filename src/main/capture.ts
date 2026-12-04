import { join } from 'node:path'
import { app, BrowserWindow, type IpcMainInvokeEvent, ipcMain } from 'electron'
import { orderedProjects, projectLabel, withoutTemplates } from '../shared/projects'
import { type CaptureEntry, MAX_CAPTURE_CHARS, type Project } from '../shared/types'
import { currentLanguage } from './i18n'
import { isAppUrl } from './pages'
import { isStringUpTo } from './validate'

const PAGE = 'capture.html'

/** `null` while locked: project names are encrypted then. */
let entries: CaptureEntry[] | null = null
let lastId: string | null = null
let win: BrowserWindow | null = null

export function showCaptureProjects(projects: Project[] | null): void {
  entries =
    projects &&
    orderedProjects(withoutTemplates(projects)).map((p) => ({
      id: p.id,
      label: projectLabel(p, projects)
    }))
  if (!entries) hideCapture()
}

function hideCapture(): void {
  if (!win?.isVisible()) return
  win.hide()
  // hands the keyboard back to the app the user was typing in
  if (process.platform === 'darwin' && !BrowserWindow.getAllWindows().some((w) => w.isVisible()))
    app.hide()
}

function createWindow(): BrowserWindow {
  const w = new BrowserWindow({
    width: 560,
    height: 340,
    show: false,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    title: 'Zarubka',
    webPreferences: {
      preload: join(__dirname, '../preload/capture.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      devTools: !app.isPackaged,
      partition: 'zarubka'
    }
  })
  w.once('ready-to-show', () => w.show())
  w.on('blur', hideCapture)
  w.on('closed', () => (win = null))
  const devUrl = !app.isPackaged && process.env.ELECTRON_RENDERER_URL
  if (devUrl) w.loadURL(`${devUrl}/${PAGE}`)
  else w.loadFile(join(__dirname, '../renderer', PAGE))
  return w
}

/** Call only while unlocked; `protect` hides the window from screen capture. */
export function showCapture(protect: boolean): void {
  const existing = win
  win = existing ?? createWindow()
  win.setContentProtection(protect)
  if (!existing) return
  existing.show()
  existing.focus()
}

function ordered(): CaptureEntry[] {
  const all = entries ?? []
  const last = all.find((e) => e.id === lastId)
  return last ? [last, ...all.filter((e) => e !== last)] : all
}

const trustedSender = (event: IpcMainInvokeEvent): boolean =>
  event.sender === win?.webContents &&
  event.senderFrame === event.sender.mainFrame &&
  isAppUrl(event.senderFrame.url, PAGE)

const validSave = (args: unknown[]): boolean => {
  const [id, text] = args
  return (
    args.length === 2 &&
    Boolean(entries?.some((e) => e.id === id)) &&
    isStringUpTo(MAX_CAPTURE_CHARS)(text) &&
    text.trim() !== ''
  )
}

/** `onSave` gets a line for the main window to add; it never reaches the vault from here. */
export function registerCaptureIpc(onSave: (id: string, text: string) => void): void {
  const handle = (
    name: string,
    valid: (args: unknown[]) => boolean,
    fn: (...args: never[]) => unknown
  ): void => {
    ipcMain.handle(`capture:${name}`, (event, ...args) => {
      if (!trustedSender(event)) throw new Error('Untrusted IPC sender')
      if (!valid(args)) throw new Error(`Invalid arguments for ${name}`)
      return fn(...(args as never[]))
    })
  }
  const none = (args: unknown[]): boolean => args.length === 0
  handle('projects', none, () => ({ language: currentLanguage(), projects: ordered() }))
  handle('save', validSave, (id: string, text: string) => {
    lastId = id
    hideCapture()
    onSave(id, text.trim())
  })
  handle('close', none, hideCapture)
}
