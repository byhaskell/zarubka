import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

// a scripted child process: each test fires close / error / data in the order it needs
class FakeChild extends EventEmitter {
  stdout = Object.assign(new EventEmitter(), { destroy: vi.fn() })
  stdin = Object.assign(new EventEmitter(), { end: vi.fn() })
  kill = vi.fn()
}
let child: FakeChild
const spawn = vi.fn(() => child)
// what enableBiometric wrote and what unlockDek read, to check both get wiped
const written: Buffer[] = []
let sealedFile: Buffer

vi.mock('node:child_process', () => ({ spawn }))
vi.mock('electron', () => ({
  app: { getPath: () => '/tmp', isPackaged: false, getAppPath: () => '/tmp' },
  systemPreferences: {}
}))
vi.mock('../../src/main/files', () => ({
  writePrivateFile: async (_path: string, data: Buffer) => {
    written.push(data)
  }
}))
vi.mock('node:fs/promises', async (importOriginal) => ({
  ...(await importOriginal<typeof import('node:fs/promises')>()),
  readFile: async () => sealedFile,
  rm: async () => {}
}))

const { enableBiometric, runHelper, unlockDek } = await import('../../src/main/biometric')
const limits = { timeoutMs: 1_000, maxOutput: 8 }

const platform = process.platform
beforeEach(() => {
  // the Touch ID path; Windows Hello has its own tests
  Object.defineProperty(process, 'platform', { value: 'darwin' })
  vi.useFakeTimers()
  child = new FakeChild()
  written.length = 0
  sealedFile = Buffer.from('{"key":"sealed"}')
})
afterEach(() => {
  Object.defineProperty(process, 'platform', { value: platform })
  vi.useRealTimers()
})

const zeroed = (b: Buffer): boolean => b.equals(Buffer.alloc(b.length))

/** Asserts the helper left nothing behind: no timer, no stdout listener, no open stdout. */
function expectCleanedUp(): void {
  expect(vi.getTimerCount()).toBe(0)
  expect(child.stdout.listenerCount('data')).toBe(0)
  expect(child.stdout.destroy).toHaveBeenCalledTimes(1)
}

/** Lets the awaited file reads and the spawn happen before the test scripts the child. */
const spawned = () => vi.waitFor(() => expect(spawn).toHaveBeenCalled())

test('close: resolves with the output, wipes the chunks and ignores later events', async () => {
  const run = runHelper('helper', [], Buffer.from('in'), limits)
  const chunk = Buffer.from('secret')
  child.stdout.emit('data', chunk)
  child.emit('close', 0)
  child.emit('error', new Error('late'))
  child.emit('close', 1)
  const { code, out } = await run
  expect(code).toBe(0)
  expect(out.toString()).toBe('secret')
  expect(zeroed(chunk)).toBe(true)
  expect(child.kill).not.toHaveBeenCalled()
  expectCleanedUp()
})

test('error: rejects, wipes the chunks and ignores the close that follows', async () => {
  const run = runHelper('helper', [], Buffer.alloc(0), limits)
  const chunk = Buffer.from('part')
  child.stdout.emit('data', chunk)
  child.emit('error', new Error('spawn EACCES'))
  child.emit('close', null)
  await expect(run).rejects.toThrow('spawn EACCES')
  expect(zeroed(chunk)).toBe(true)
  expect(child.kill).toHaveBeenCalledTimes(1)
  expectCleanedUp()
})

test('timeout: kills once, wipes the chunks, later output is not collected', async () => {
  const run = runHelper('helper', [], Buffer.alloc(0), limits)
  const chunk = Buffer.from('part')
  child.stdout.emit('data', chunk)
  vi.advanceTimersByTime(limits.timeoutMs)
  child.stdout.emit('data', Buffer.from('late'))
  child.emit('error', new Error('kill failed'))
  child.emit('close', null)
  await expect(run).rejects.toThrow('timed out')
  expect(zeroed(chunk)).toBe(true)
  expect(child.kill).toHaveBeenCalledTimes(1)
  expectCleanedUp()
})

test('overflow: kills once, wipes every chunk including the one that overflowed', async () => {
  const run = runHelper('helper', [], Buffer.alloc(0), limits)
  const first = Buffer.from('12345')
  const second = Buffer.from('67890')
  child.stdout.emit('data', first)
  child.stdout.emit('data', second)
  child.emit('close', 0)
  await expect(run).rejects.toThrow('too much')
  expect(zeroed(first) && zeroed(second)).toBe(true)
  expect(child.kill).toHaveBeenCalledTimes(1)
  expectCleanedUp()
})

test('the helper gets no stderr pipe that nobody would read, and no console window on Windows', async () => {
  const run = runHelper('helper', ['seal'], Buffer.alloc(0), limits)
  child.emit('close', 0)
  await run
  expect(spawn).toHaveBeenLastCalledWith('helper', ['seal'], {
    stdio: ['pipe', 'pipe', 'ignore'],
    windowsHide: true
  })
})

test('enableBiometric wipes the sealed blob once written, and when sealing fails', async () => {
  const live = Buffer.alloc(32, 7)
  spawn.mockClear()
  const ok = enableBiometric(live)
  await spawned()
  child.stdout.emit('data', Buffer.from('blob'))
  child.emit('close', 0)
  await ok
  expect(written).toHaveLength(1)
  expect(zeroed(written[0])).toBe(true)
  // the session key it was given stays usable
  expect(live.equals(Buffer.alloc(32, 7))).toBe(true)

  child = new FakeChild()
  spawn.mockClear()
  const failed = enableBiometric(live)
  await spawned()
  child.stdout.emit('data', Buffer.from('partial'))
  child.emit('close', 1)
  await expect(failed).rejects.toThrow('Touch ID')
  expect(written).toHaveLength(1)
})

test('unlockDek wipes the sealed blob it read, whatever the helper does', async () => {
  spawn.mockClear()
  const opened = unlockDek()
  await spawned()
  child.stdout.emit('data', Buffer.alloc(32, 9))
  child.emit('close', 0)
  expect(await opened).toEqual(Buffer.alloc(32, 9))
  expect(zeroed(sealedFile)).toBe(true)

  sealedFile = Buffer.from('{"key":"sealed"}')
  child = new FakeChild()
  spawn.mockClear()
  const broken = unlockDek()
  await spawned()
  child.emit('error', new Error('spawn EACCES'))
  await expect(broken).rejects.toThrow('EACCES')
  expect(zeroed(sealedFile)).toBe(true)
})
