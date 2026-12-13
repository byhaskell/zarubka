import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { VaultData } from '../../src/shared/types'

type Handler = (event: unknown, ...args: unknown[]) => unknown
const handlers = new Map<string, Handler>()

const userData = mkdtempSync(join(tmpdir(), 'zarubka-ipc-handlers-'))
const vaultPath = join(userData, 'vault.zrb')

let clipboardText = ''
let openPaths: string[] = []
let saveTo: string | undefined
const trashed: string[] = []
const shortcuts = new Set<string>()

vi.mock('electron', () => ({
  app: { isPackaged: true, getPath: () => userData },
  ipcMain: { handle: (name: string, fn: Handler) => handlers.set(name, fn) },
  ClipboardItem: class {
    constructor(readonly items: Record<string, string>) {}
  },
  clipboard: {
    write: async ([item]: { items: Record<string, string> }[]) => {
      clipboardText = item.items['text/plain']
    },
    readText: async () => clipboardText,
    clear: () => {
      clipboardText = ''
    }
  },
  dialog: {
    showOpenDialog: async () => ({ canceled: openPaths.length === 0, filePaths: openPaths }),
    showSaveDialog: async () => ({ canceled: !saveTo, filePath: saveTo })
  },
  shell: {
    trashItem: async (path: string) => {
      trashed.push(path)
    }
  },
  globalShortcut: {
    register: (accelerator: string) => shortcuts.add(accelerator) && true,
    unregister: (accelerator: string) => shortcuts.delete(accelerator),
    isRegistered: (accelerator: string) => shortcuts.has(accelerator)
  }
}))

// the Touch ID helper is an OS boundary
const biometric = {
  biometricEnabled: vi.fn(() => false),
  biometricSupported: vi.fn(async () => true),
  disableBiometric: vi.fn(async () => {}),
  enableBiometric: vi.fn(async (_dek: Buffer) => {}),
  unlockDek: vi.fn(async (): Promise<Buffer | 'cancelled' | 'stale'> => 'cancelled')
}
vi.mock('../../src/main/biometric', () => biometric)
const tray = { showTrayProjects: vi.fn(), refreshTray: vi.fn() }
vi.mock('../../src/main/tray', () => tray)
let autostartOn = false
const autostart = {
  autostartEnabled: () => autostartOn,
  setAutostart: vi.fn(async (enabled: boolean) => {
    autostartOn = enabled
    return enabled
  })
}
vi.mock('../../src/main/autostart', () => autostart)
let remindersOn = true
const reminders = {
  remindersEnabled: () => remindersOn,
  setReminders: vi.fn(async (enabled: boolean) => {
    remindersOn = enabled
    return enabled
  })
}
vi.mock('../../src/main/reminders', () => reminders)

const { registerIpc } = await import('../../src/main/ipc')
const { Session } = await import('../../src/main/session')
const { SHORTCUT } = await import('../../src/main/shortcut')
const { MAX_IMPORT_PROJECT_CHARS } = await import('../../src/main/validate')
const { emptyVaultData } = await import('../../src/shared/types')

const APP_URL = pathToFileURL(join(__dirname, '../../src/renderer/index.html')).href
const mainFrame = { url: APP_URL }
const webContents = { mainFrame }
const trusted = { sender: webContents, senderFrame: mainFrame }

const onLocked = vi.fn()
const onVaultData = vi.fn()

function register(): void {
  registerIpc(
    new Session(vaultPath),
    vaultPath,
    () => ({ webContents }) as never,
    onLocked,
    onVaultData
  )
}
register()

const call = (name: string, ...args: unknown[]): Promise<unknown> =>
  Promise.resolve().then(() => (handlers.get(`zarubka:${name}`) as Handler)(trusted, ...args))

const DATE = '2026-12-01T10:00:00.000Z'
const backupDir = mkdtempSync(join(tmpdir(), 'zarubka-ipc-backups-'))
const dataWithProject = (): VaultData => {
  const data = emptyVaultData()
  return {
    ...data,
    projects: [
      { id: 'p1', name: 'Alpha', content: 'host #доступи', createdAt: DATE, updatedAt: DATE }
    ],
    settings: { ...data.settings, backupDir }
  }
}

let recoveryKey = ''
let sealedDek: Buffer | null = null

beforeEach(() => {
  vi.clearAllMocks()
  openPaths = []
  saveTo = undefined
})

describe('vault lifecycle', () => {
  test('status names the vault file when it cannot be read', async () => {
    writeFileSync(vaultPath, 'not json')
    try {
      await expect(call('status')).rejects.toThrow(`${vaultPath}\nCorrupted vault file`)
    } finally {
      rmSync(vaultPath)
    }
    expect(await call('status')).toEqual({
      vault: 'new',
      platform: process.platform,
      biometricSupported: true,
      biometricEnabled: false
    })
  })

  test('setup creates the vault, unlocks it and refreshes the tray', async () => {
    const result = (await call('setup', 'pass1234')) as { data: VaultData; recoveryKey: string }
    recoveryKey = result.recoveryKey
    expect(recoveryKey).toMatch(/\S{20,}/)
    expect(result.data).toEqual(emptyVaultData())
    expect(existsSync(vaultPath)).toBe(true)
    expect(onVaultData).toHaveBeenCalledWith(result.data)
    expect(tray.showTrayProjects).toHaveBeenCalledWith([])
    expect(await call('status')).toMatchObject({ vault: 'unlocked' })
    await expect(call('setup', 'pass1234')).rejects.toThrow('Vault already exists')
  })

  test('save refuses a backup folder the user never picked', async () => {
    await expect(call('save', dataWithProject())).rejects.toThrow('Invalid arguments for save')
  })

  test('a cancelled folder dialog trusts nothing', async () => {
    expect(await call('pickBackupDir')).toBeNull()
    await expect(call('backupNow', backupDir)).rejects.toThrow('Invalid arguments')
  })

  test('save with a picked backup folder writes the vault and takes the daily backup', async () => {
    openPaths = [backupDir]
    expect(await call('pickBackupDir')).toBe(backupDir)
    const data = dataWithProject()
    await call('save', data)
    expect(onVaultData).toHaveBeenCalledWith(data)
    expect(tray.showTrayProjects).toHaveBeenCalledWith(data.projects)
    // backupNow runs after the queued one, so the folder is settled afterwards
    const status = (await call('backupNow', backupDir)) as { at?: string }
    expect(status.at).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(await call('backupStatus')).toEqual(status)
    expect(readdirSync(backupDir)).toEqual([expect.stringMatching(/^zarubka-backup-.*\.zrb$/)])
  })

  test('lock waits for writes, wipes the key, empties the tray and clears a copied secret', async () => {
    await call('copySecret', 'token-123')
    expect(clipboardText).toBe('token-123')
    await call('lock')
    expect(clipboardText).toBe('')
    expect(tray.showTrayProjects).toHaveBeenCalledWith(null)
    expect(onLocked).toHaveBeenCalledOnce()
    expect(await call('status')).toMatchObject({ vault: 'locked' })
  })

  test('password unlock: wrong password gives null, the right one opens the saved data', async () => {
    expect(await call('unlockWithPassword', 'wrong-pw')).toBeNull()
    expect(onVaultData).not.toHaveBeenCalled()
    const data = (await call('unlockWithPassword', 'pass1234')) as VaultData
    expect(data.projects.map((p) => p.name)).toEqual(['Alpha'])
    expect(onVaultData).toHaveBeenCalledWith(data)
  })

  test('setBiometric hands the session key to Touch ID, and turns it off on request', async () => {
    biometric.enableBiometric.mockImplementation(async (dek: Buffer) => {
      sealedDek = Buffer.from(dek)
    })
    await call('setBiometric', true)
    expect(sealedDek).toHaveLength(32)
    await call('setBiometric', false)
    expect(biometric.disableBiometric).toHaveBeenCalledOnce()
    await expect(call('setBiometric', 'yes')).rejects.toThrow('Invalid arguments')
  })

  test('biometric unlock: cancelled, stale and success', async () => {
    await call('lock')
    biometric.unlockDek.mockResolvedValueOnce('cancelled')
    expect(await call('unlockWithBiometric')).toBe('cancelled')
    biometric.unlockDek.mockResolvedValueOnce('stale')
    expect(await call('unlockWithBiometric')).toBe('stale')
    expect(biometric.disableBiometric).not.toHaveBeenCalled()

    // a key that no longer opens the vault: Touch ID is switched off
    biometric.unlockDek.mockResolvedValueOnce(Buffer.alloc(32, 7))
    expect(await call('unlockWithBiometric')).toBe('stale')
    expect(biometric.disableBiometric).toHaveBeenCalledOnce()
    expect(await call('status')).toMatchObject({ vault: 'locked' })

    biometric.unlockDek.mockResolvedValueOnce(Buffer.from(sealedDek as Buffer))
    const data = (await call('unlockWithBiometric')) as VaultData
    expect(data.projects[0].name).toBe('Alpha')
    expect(onVaultData).toHaveBeenCalledWith(data)
    expect(await call('status')).toMatchObject({ vault: 'unlocked' })
  })

  test('setBiometric while locked fails instead of sealing nothing', async () => {
    await call('lock')
    await expect(call('setBiometric', true)).rejects.toThrow('Vault is locked')
  })

  test('recover: a wrong key changes nothing, the right one sets a new password', async () => {
    expect(await call('recover', 'not-the-key', 'newpass99')).toBeNull()
    expect(onVaultData).not.toHaveBeenCalled()
    const result = (await call('recover', recoveryKey, 'newpass99')) as {
      data: VaultData
      recoveryKey: string
    }
    expect(result.data.projects[0].name).toBe('Alpha')
    expect(result.recoveryKey).not.toBe(recoveryKey)
    expect(onVaultData).toHaveBeenCalledWith(result.data)
    recoveryKey = result.recoveryKey
    await call('lock')
    expect(await call('unlockWithPassword', 'pass1234')).toBeNull()
    expect(await call('unlockWithPassword', 'newpass99')).not.toBeNull()
  })

  test('changePassword and regenerateRecoveryKey check the current password', async () => {
    expect(await call('changePassword', 'wrong-pw', 'other123')).toBe(false)
    expect(await call('changePassword', 'newpass99', 'other123')).toBe(true)
    expect(await call('regenerateRecoveryKey', 'newpass99')).toBeNull()
    const key = await call('regenerateRecoveryKey', 'other123')
    expect(key).toEqual(expect.any(String))
    expect(key).not.toBe(recoveryKey)
    await expect(call('changePassword', 'only-one')).rejects.toThrow('Invalid arguments')
  })

  test('copyRecoveryKey puts the key on the clipboard', async () => {
    await call('copyRecoveryKey', recoveryKey)
    expect(clipboardText).toBe(recoveryKey)
    await expect(call('copyRecoveryKey', 'x'.repeat(257))).rejects.toThrow('Invalid arguments')
  })

  test('a backup folder stored in the vault is trusted again after a restart', async () => {
    register()
    await expect(call('backupNow', backupDir)).rejects.toThrow('Invalid arguments')
    await call('unlockWithPassword', 'other123')
    expect(await call('backupNow', backupDir)).toMatchObject({ at: expect.any(String) })
  })
})

describe('global shortcut', () => {
  test('is on by default and the choice is stored outside the vault', async () => {
    expect(await call('getGlobalShortcut')).toEqual({ enabled: true, registered: false })
    expect(await call('setGlobalShortcut', true)).toEqual({ enabled: true, registered: true })
    expect(shortcuts.has(SHORTCUT)).toBe(true)
    expect(await call('setGlobalShortcut', false)).toEqual({ enabled: false, registered: false })
    expect(JSON.parse(readFileSync(join(userData, 'prefs.json'), 'utf8'))).toEqual({
      globalShortcut: false
    })
    expect(await call('getGlobalShortcut')).toEqual({ enabled: false, registered: false })
    await expect(call('setGlobalShortcut', 'on')).rejects.toThrow('Invalid arguments')
  })
})

describe('autostart', () => {
  test('reports and changes the system login item', async () => {
    expect(await call('getAutostart')).toBe(false)
    expect(await call('setAutostart', true)).toBe(true)
    expect(await call('getAutostart')).toBe(true)
    await expect(call('setAutostart', 'yes')).rejects.toThrow('Invalid arguments')
    expect(autostart.setAutostart).toHaveBeenCalledOnce()
  })
})

describe('reminders', () => {
  test('reports and switches the daily reminders', async () => {
    expect(await call('getReminders')).toBe(true)
    expect(await call('setReminders', false)).toBe(false)
    expect(await call('getReminders')).toBe(false)
    await expect(call('setReminders', 'off')).rejects.toThrow('Invalid arguments')
    expect(reminders.setReminders).toHaveBeenCalledOnce()
  })
})

describe('import and export', () => {
  const dir = mkdtempSync(join(tmpdir(), 'zarubka-ipc-io-'))

  test('saveRecoveryKeyFile writes the key where the user chose', async () => {
    saveTo = join(dir, 'key.txt')
    await call('saveRecoveryKeyFile', 'RK-1234')
    expect(readFileSync(saveTo, 'utf8')).toContain('RK-1234')
  })

  test('exportMarkdown writes the note, or reports a cancelled dialog', async () => {
    expect(await call('exportMarkdown', 'Alpha', '# hi')).toBe(false)
    saveTo = join(dir, 'alpha.md')
    expect(await call('exportMarkdown', 'Alpha', '# hi')).toBe(true)
    expect(readFileSync(saveTo, 'utf8')).toBe('# hi')
  })

  test('an encrypted export can be picked and imported back with its password', async () => {
    saveTo = join(dir, 'alpha.zrbx')
    const projects = [{ id: 'p1', name: 'Alpha', content: 'x' }]
    const attachments = { '0123456789abcdef': 'AAAA' }
    expect(await call('exportEncrypted', 'Alpha', projects, attachments, 'export12')).toBe(true)
    openPaths = [saveTo]
    expect(await call('pickEncryptedFile')).toBe('alpha.zrbx')
    expect(await call('importEncrypted', 'wrong-pw')).toBeNull()
    expect(await call('importEncrypted', 'export12')).toEqual({ projects, attachments })
  })

  test('an export larger than a vault could hold is refused before the dialog', async () => {
    const part = 'x'.repeat(MAX_IMPORT_PROJECT_CHARS)
    const projects = Array.from({ length: 13 }, (_, i) => ({ name: `P${i}`, content: part }))
    await expect(call('exportEncrypted', 'Big', projects, {}, 'export12')).rejects.toThrow(
      'Invalid arguments'
    )
  })

  test('text files are imported and only those files are moved to the trash', async () => {
    const sub = join(dir, 'notes')
    mkdirSync(sub)
    const note = join(sub, 'Beta.md')
    writeFileSync(note, 'line #ідея')
    openPaths = [note]
    expect(await call('importTextFiles')).toEqual({
      projects: [{ name: 'Beta', content: 'line #ідея' }],
      count: 1
    })
    await call('trashImportedFiles')
    expect(trashed).toEqual([note])
  })

  test('a password CSV and a notes folder come in through their own dialogs', async () => {
    const csv = join(dir, 'pw.csv')
    writeFileSync(csv, 'name,password\nMail,p1\n')
    openPaths = [csv]
    expect(await call('importPasswordCsv')).toEqual({
      projects: [{ name: 'pw', content: 'Mail #доступи\npassword: p1\n' }],
      count: 1
    })
    const folder = join(dir, 'vault')
    mkdirSync(folder)
    writeFileSync(join(folder, 'Note.md'), 'x')
    openPaths = [folder]
    expect(await call('importNotesFolder')).toEqual({
      projects: [{ name: 'Note', content: 'x' }],
      count: 1
    })
  })
})

describe('interface language', () => {
  test('is read and changed over IPC, and only to a known language', async () => {
    expect(await call('getLanguage')).toBe('uk')
    await call('setLanguage', 'en')
    expect(await call('getLanguage')).toBe('en')
    expect(JSON.parse(readFileSync(join(userData, 'prefs.json'), 'utf8')).language).toBe('en')
    await expect(call('setLanguage', 'de')).rejects.toThrow('Invalid arguments')
    await expect(call('setLanguage')).rejects.toThrow('Invalid arguments')
    await expect(call('setLanguage', 'en', 1)).rejects.toThrow('Invalid arguments')
    await call('setLanguage', 'uk')
  })
})
