import { app } from 'electron'
import { existsSync } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const HIDDEN = '--hidden'
const ARGS = [HIDDEN]

// appData is $XDG_CONFIG_HOME or ~/.config on Linux, where desktops look for autostart entries
const desktopFile = (): string => join(app.getPath('appData'), 'autostart', 'zarubka.desktop')

export function autostartEnabled(): boolean {
  if (process.platform === 'linux') return existsSync(desktopFile())
  return app.getLoginItemSettings({ args: ARGS }).openAtLogin
}

export async function setAutostart(enabled: boolean): Promise<boolean> {
  if (process.platform !== 'linux') app.setLoginItemSettings({ openAtLogin: enabled, args: ARGS })
  else if (!enabled) await rm(desktopFile(), { force: true })
  else {
    // an AppImage runs from a temporary mount; the entry must start the image itself
    const exec = process.env.APPIMAGE ?? process.execPath
    await mkdir(dirname(desktopFile()), { recursive: true })
    await writeFile(
      desktopFile(),
      `[Desktop Entry]\nType=Application\nName=Zarubka\nExec="${exec}" ${HIDDEN}\nX-GNOME-Autostart-enabled=true\n`
    )
  }
  return autostartEnabled()
}

/** Started by the system at login: only the tray icon, no window. */
export function startedHidden(argv = process.argv): boolean {
  // macOS starts login items without arguments
  if (process.platform === 'darwin')
    return app.getLoginItemSettings({ args: ARGS }).wasOpenedAtLogin
  return argv.includes(HIDDEN)
}
