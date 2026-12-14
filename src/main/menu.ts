import { app, Menu, type MenuItemConstructorOptions } from 'electron'
import { t } from './i18n'

type Role = NonNullable<MenuItemConstructorOptions['role']>

let installed = false

const item = (role: Role, label: string): MenuItemConstructorOptions => ({ role, label })
const separator: MenuItemConstructorOptions = { type: 'separator' }

function template(): MenuItemConstructorOptions[] {
  const mac = process.platform === 'darwin'
  const appMenu: MenuItemConstructorOptions = {
    role: 'appMenu',
    label: app.name,
    submenu: [
      item('about', t('main.menu.about')),
      separator,
      item('services', t('main.menu.services')),
      separator,
      item('hide', t('main.menu.hide')),
      item('hideOthers', t('main.menu.hideOthers')),
      item('unhide', t('main.menu.showAll')),
      separator,
      item('quit', t('main.menu.quit'))
    ]
  }
  return [
    ...(mac ? [appMenu] : []),
    {
      role: 'editMenu',
      label: t('main.menu.edit'),
      submenu: [
        item('undo', t('main.menu.undo')),
        item('redo', t('main.menu.redo')),
        separator,
        item('cut', t('main.menu.cut')),
        item('copy', t('main.menu.copy')),
        item('paste', t('main.menu.paste')),
        item('selectAll', t('main.menu.selectAll'))
      ]
    },
    {
      role: 'windowMenu',
      label: t('main.menu.window'),
      submenu: mac
        ? [
            item('minimize', t('main.menu.minimize')),
            item('zoom', t('main.menu.zoom')),
            item('close', t('main.menu.close')),
            separator,
            item('front', t('main.menu.front'))
          ]
        : [item('minimize', t('main.menu.minimize')), item('close', t('main.menu.close'))]
    }
  ]
}

/** Replaces the default menu, whose Reload drops unsaved text and desyncs the lock screen from main. */
export function installAppMenu(): void {
  installed = true
  refreshAppMenu()
}

export function refreshAppMenu(): void {
  if (installed) Menu.setApplicationMenu(Menu.buildFromTemplate(template()))
}
