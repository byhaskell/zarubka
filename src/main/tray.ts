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

function trayIcon(): Electron.NativeImage {
  const dir = app.isPackaged
    ? join(process.resourcesPath, 'tray')
    : join(app.getAppPath(), 'resources')
  if (process.platform !== 'darwin') return nativeImage.createFromPath(join(dir, 'tray.png'))
  // template images follow the menu bar's light/dark appearance; @2x is picked up automatically
  const image = nativeImage.createFromPath(join(dir, 'trayTemplate.png'))
  image.setTemplateImage(true)
  return image
}

export function createTray(a: Actions): void {
  actions = a
  tray = new Tray(trayIcon())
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
