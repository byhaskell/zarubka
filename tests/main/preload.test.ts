import { expect, test, vi } from 'vitest'
import type { ZarubkaApi } from '../../src/shared/types'

type Listener = (event: unknown, ...args: unknown[]) => void
const exposed = new Map<string, unknown>()
const listeners = new Map<string, Listener>()
const invoke = vi.fn(async (..._args: unknown[]) => 'result')

vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: (key: string, api: unknown) => exposed.set(key, api) },
  ipcRenderer: {
    invoke,
    on: (channel: string, fn: Listener) => listeners.set(channel, fn),
    removeListener: (channel: string, fn: Listener) => {
      if (listeners.get(channel) === fn) listeners.delete(channel)
    }
  }
}))

await import('../../src/preload/index')
const api = exposed.get('zarubka') as ZarubkaApi

const INVOKED = [
  'status',
  'setup',
  'unlockWithPassword',
  'unlockWithBiometric',
  'setBiometric',
  'recover',
  'save',
  'lock',
  'changePassword',
  'regenerateRecoveryKey',
  'copyRecoveryKey',
  'copySecret',
  'pickBackupDir',
  'backupStatus',
  'backupNow',
  'getGlobalShortcut',
  'getLanguage',
  'setLanguage',
  'setGlobalShortcut',
  'getAutostart',
  'setAutostart',
  'getReminders',
  'setReminders',
  'saveRecoveryKeyFile',
  'importTextFiles',
  'importPasswordCsv',
  'importNotesFolder',
  'trashImportedFiles',
  'pickEncryptedFile',
  'importEncrypted',
  'exportMarkdown',
  'exportEncrypted'
] as const
const LISTENERS = [
  'onLockRequest',
  'onSystemUnlock',
  'onOpenProject',
  'onOpenTasks',
  'onCapture'
] as const

test('only the zarubka API is exposed, with nothing beyond the known methods', () => {
  expect([...exposed.keys()]).toEqual(['zarubka'])
  expect(Object.keys(api).sort()).toEqual([...INVOKED, ...LISTENERS].sort())
})

test.each(INVOKED)('%s invokes its own channel with the arguments as given', async (name) => {
  invoke.mockClear()
  const method = api[name] as (...args: unknown[]) => Promise<unknown>
  expect(await method('a', 2)).toBe('result')
  expect(invoke).toHaveBeenCalledExactlyOnceWith(`zarubka:${name}`, 'a', 2)
})

test('the listeners subscribe to their events and pass on only the payload', () => {
  const lock = vi.fn()
  const unlocked = vi.fn()
  const open = vi.fn()
  const tasks = vi.fn()
  api.onLockRequest(lock)
  api.onSystemUnlock(unlocked)
  api.onOpenProject(open)
  api.onOpenTasks(tasks)
  const sender = { sender: 'renderer internals' }
  listeners.get('zarubka:lock-request')?.(sender, 'system')
  listeners.get('zarubka:system-unlocked')?.(sender, 'ignored')
  listeners.get('zarubka:open-project')?.(sender, 'p1')
  listeners.get('zarubka:open-tasks')?.(sender, 'ignored')
  expect(lock).toHaveBeenCalledExactlyOnceWith('system')
  expect(unlocked).toHaveBeenCalledExactlyOnceWith()
  expect(open).toHaveBeenCalledExactlyOnceWith('p1')
  expect(tasks).toHaveBeenCalledExactlyOnceWith()
})

test('a captured line reaches its listener until it unsubscribes', () => {
  const capture = vi.fn()
  const stop = api.onCapture(capture)
  listeners.get('zarubka:capture')?.({ sender: 'renderer internals' }, 'p1', 'buy a domain')
  expect(capture).toHaveBeenCalledExactlyOnceWith('p1', 'buy a domain')
  stop()
  expect(listeners.has('zarubka:capture')).toBe(false)
})
