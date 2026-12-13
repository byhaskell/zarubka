import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import type { Language } from '../../src/shared/i18n'
import type { AppStatus, LockReason, VaultData, ZarubkaApi } from '../../src/shared/types'
import { emptyVaultData } from '../../src/shared/types'

// CodeMirror measures text through Range rects, which jsdom does not implement
const rects = (): DOMRect[] => []
Range.prototype.getClientRects = rects as unknown as Range['getClientRects']
Range.prototype.getBoundingClientRect = () => new DOMRect()

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const DATE = '2026-12-01T10:00:00.000Z'

/** Synthetic demo vault: two projects, a subproject, tasks, a #доступи block, one trash entry. */
export function demoData(): VaultData {
  const data = emptyVaultData()
  data.projects.push(
    {
      id: 'app',
      name: 'Мобільний застосунок',
      content:
        '## Зустріч\n- [ ] зібрати збірку\n- [x] надіслати кошторис\n\nstaging #доступи\nuser: demo\npassword: s3cret\n\nідея #ідея',
      createdAt: DATE,
      updatedAt: DATE
    },
    {
      id: 'design',
      name: 'Дизайн',
      parentId: 'app',
      content: '- [ ] темна тема',
      createdAt: DATE,
      updatedAt: DATE
    },
    { id: 'site', name: 'Сайт', content: 'оновити портфоліо', createdAt: DATE, updatedAt: DATE }
  )
  data.trash = [
    {
      project: { id: 'old', name: 'Старе', content: 'x', createdAt: DATE, updatedAt: DATE },
      deletedAt: new Date().toISOString()
    }
  ]
  return data
}

type Listeners = {
  lock?: (reason: LockReason) => void
  systemUnlock?: () => void
  openProject?: (id: string) => void
  openTasks?: () => void
  capture?: (id: string, text: string) => void
}

/** Installs a mock window.zarubka; every method is a vi.fn that tests can override. */
export function installApi(status: Partial<AppStatus> = {}, data: VaultData = demoData()) {
  const listeners: Listeners = {}
  // what the next unlock reads: the vault as last saved
  let stored = data
  const api = {
    status: vi.fn(async () => ({
      vault: 'locked',
      platform: 'darwin',
      biometricSupported: false,
      biometricEnabled: false,
      ...status
    })),
    setup: vi.fn(async () => ({ data, recoveryKey: 'AAAA-BBBB-CCCC-DDDD-EEEE-FFFF-GGGG-HHHH' })),
    unlockWithPassword: vi.fn(async (password: string) => (password === 'right' ? stored : null)),
    unlockWithBiometric: vi.fn(async () => 'cancelled' as const),
    setBiometric: vi.fn(async () => {}),
    recover: vi.fn(async () => ({ data, recoveryKey: 'ZZZZ-YYYY-XXXX-WWWW-VVVV-UUUU-TTTT-SSSS' })),
    save: vi.fn(async (next: VaultData) => {
      stored = next
    }),
    lock: vi.fn(async () => {}),
    changePassword: vi.fn(async () => true),
    regenerateRecoveryKey: vi.fn(async () => 'NEWK-EYAA-BBBB-CCCC-DDDD-EEEE-FFFF-GGGG'),
    onLockRequest: vi.fn((cb: (reason: LockReason) => void) => {
      listeners.lock = cb
    }),
    onSystemUnlock: vi.fn((cb: () => void) => {
      listeners.systemUnlock = cb
    }),
    onOpenProject: vi.fn((cb: (id: string) => void) => {
      listeners.openProject = cb
    }),
    onOpenTasks: vi.fn((cb: () => void) => {
      listeners.openTasks = cb
    }),
    onCapture: vi.fn((cb: (id: string, text: string) => void) => {
      listeners.capture = cb
      return () => {
        if (listeners.capture === cb) listeners.capture = undefined
      }
    }),
    copyRecoveryKey: vi.fn(async () => {}),
    copySecret: vi.fn(async () => {}),
    pickBackupDir: vi.fn(async () => '/Users/demo/Backups'),
    backupStatus: vi.fn(async () => ({})),
    backupNow: vi.fn(async () => ({ at: DATE })),
    getGlobalShortcut: vi.fn(async () => ({ enabled: true, registered: true })),
    setGlobalShortcut: vi.fn(async (enabled: boolean) => ({ enabled, registered: enabled })),
    getAutostart: vi.fn(async () => false),
    setAutostart: vi.fn(async (enabled: boolean) => enabled),
    getReminders: vi.fn(async () => true),
    setReminders: vi.fn(async (enabled: boolean) => enabled),
    getLanguage: vi.fn(async (): Promise<Language> => 'uk'),
    setLanguage: vi.fn(async (_lang: Language) => {}),
    saveRecoveryKeyFile: vi.fn(async () => {}),
    importTextFiles: vi.fn(async () => ({
      projects: [{ name: 'notes', content: '- [ ] з файлу' }],
      count: 1
    })),
    importPasswordCsv: vi.fn(async () => ({
      projects: [{ name: 'bitwarden', content: 'GitHub #доступи\npassword: p\n' }],
      count: 1
    })),
    importNotesFolder: vi.fn(async () => ({
      projects: [
        { id: 'folder:Робота', name: 'Робота', content: '' },
        { name: 'План', parentId: 'folder:Робота', content: 'кроки' }
      ],
      count: 1
    })),
    trashImportedFiles: vi.fn(async () => {}),
    pickEncryptedFile: vi.fn(async () => 'backup.zrbx'),
    importEncrypted: vi.fn(async (password: string) =>
      password === 'right'
        ? { projects: [{ name: 'Імпорт', content: 'текст' }], attachments: {} }
        : null
    ),
    exportMarkdown: vi.fn(async () => true),
    exportEncrypted: vi.fn(async () => true)
  } satisfies ZarubkaApi
  window.zarubka = api
  return { api, listeners, data }
}
