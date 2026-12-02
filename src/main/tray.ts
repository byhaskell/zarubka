import { app, Menu, type MenuItemConstructorOptions, nativeImage, Tray } from 'electron'
import { join } from 'node:path'
import { isSubproject, orderedProjects } from '../shared/projects'
import type { Project } from '../shared/types'

type Actions = {
  show(): void
  openProject(id: string): void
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

/** `null` while locked: project names are encrypted then. */
export function showTrayProjects(projects: Project[] | null): void {
  if (!tray) return
  const items: MenuItemConstructorOptions[] =
    projects === null
      ? [{ label: 'Розблокувати…', click: () => actions.show() }]
      : [
          ...orderedProjects(projects).map((p) => {
            // keep only the id in the closure: `p` carries the whole note text
            const { id } = p
            return {
              label: isSubproject(p, projects) ? `   › ${p.name}` : p.name,
              click: () => actions.openProject(id)
            }
          }),
          ...(projects.length ? [{ type: 'separator' as const }] : []),
          { label: 'Показати вікно', click: () => actions.show() },
          { label: 'Заблокувати', click: () => actions.lock() }
        ]
  tray.setContextMenu(
    Menu.buildFromTemplate([
      ...items,
      { type: 'separator' },
      { label: 'Завершити', click: () => actions.quit() }
    ])
  )
}
