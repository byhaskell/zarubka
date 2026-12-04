import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

// a scripted child process: each test fires close / error / data in the order it needs
class FakeChild extends EventEmitter {
  stdout = new EventEmitter()
  stdin = Object.assign(new EventEmitter(), { end: vi.fn() })
  kill = vi.fn()
}
let child: FakeChild

vi.mock('node:child_process', () => ({ spawn: () => child }))
vi.mock('electron', () => ({
  app: { getPath: () => '/tmp', isPackaged: false, getAppPath: () => '/tmp' },
  systemPreferences: {}
}))

const { runHelper } = await import('../../src/main/biometric')
const limits = { timeoutMs: 1_000, maxOutput: 8 }

beforeEach(() => {
  vi.useFakeTimers()
  child = new FakeChild()
})
afterEach(() => {
  vi.useRealTimers()
})

const zeroed = (b: Buffer): boolean => b.equals(Buffer.alloc(b.length))

/** Asserts the helper left nothing behind: no timer, no stdout listener. */
function expectCleanedUp(): void {
  expect(vi.getTimerCount()).toBe(0)
  expect(child.stdout.listenerCount('data')).toBe(0)
}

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
