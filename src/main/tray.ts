import { app, Menu, type MenuItemConstructorOptions, nativeImage, Tray } from 'electron'
import { join } from 'node:path'
import { isSubproject, orderedProjects } from '../shared/projects'
import type { Project } from '../shared/types'
import { t } from './i18n'

type Actions = {
  show(): void
  openProject(id: string): void
  capture(): void
  lock(): void
  quit(): void
}

let tray: Tray | null = null
let actions: Actions

function trayIcon(locked: boolean): Electron.NativeImage {
  const dir = app.isPackaged
    ? join(process.resourcesPath, 'tray')
    : join(app.getAppPath(), 'resources')
  if (process.platform !== 'darwin') return nativeImage.createFromPath(join(dir, 'tray.png'))
  // in the menu bar the colour tells locked from unlocked; @2x is picked up automatically
  return nativeImage.createFromPath(join(dir, locked ? 'trayLocked.png' : 'trayUnlocked.png'))
}

export function createTray(a: Actions): void {
  actions = a
  tray = new Tray(trayIcon(true))
  tray.setToolTip('Zarubka')
  if (process.platform !== 'darwin') tray.on('click', () => actions.show())
  showTrayProjects(null)
}

type Entry = { id: string; label: string }

/** What the menu shows; only ids and labels, since a project carries its whole note text. */
let entries: Entry[] | null = null

/** `null` while locked: project names are encrypted then. */
export function showTrayProjects(projects: Project[] | null): void {
  entries =
    projects &&
    orderedProjects(projects).map((p) => ({
      id: p.id,
      label: isSubproject(p, projects) ? `   › ${p.name}` : p.name
    }))
  if (tray && process.platform === 'darwin') tray.setImage(trayIcon(entries === null))
  refreshTray()
}

/** Rebuilds the menu in the current interface language. */
export function refreshTray(): void {
  if (!tray) return
  const items: MenuItemConstructorOptions[] =
    entries === null
      ? [{ label: t('main.tray.unlock'), click: () => actions.show() }]
      : [
          ...entries.map(({ id, label }) => ({ label, click: () => actions.openProject(id) })),
          ...(entries.length ? [{ type: 'separator' as const }] : []),
          { label: t('main.tray.capture'), click: () => actions.capture() },
          { label: t('main.tray.show'), click: () => actions.show() },
          { label: t('main.tray.lock'), click: () => actions.lock() }
        ]
  tray.setContextMenu(
    Menu.buildFromTemplate([
      ...items,
      { type: 'separator' },
      { label: t('main.tray.quit'), click: () => actions.quit() }
    ])
  )
}
