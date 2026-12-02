import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createLockRequester } from '../../src/main/autoLock'

let unlocked: boolean
const asked = vi.fn()
const forced = vi.fn(() => {
  unlocked = false
})
const lockSoon = (): ReturnType<typeof createLockRequester> =>
  createLockRequester({
    isUnlocked: () => unlocked,
    askRenderer: asked,
    forceLock: forced,
    graceMs: 15_000
  })

beforeEach(() => {
  vi.useFakeTimers()
  unlocked = true
  asked.mockClear()
  forced.mockClear()
})
afterEach(() => vi.useRealTimers())

test('a hung renderer: main locks by itself after the grace period', () => {
  const request = lockSoon()
  request('system')
  expect(asked).toHaveBeenCalledWith('system')
  vi.advanceTimersByTime(14_999)
  expect(forced).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(forced).toHaveBeenCalledOnce()
})

test('a renderer that locks in time is not forced', () => {
  const request = lockSoon()
  request('user')
  unlocked = false
  vi.advanceTimersByTime(60_000)
  expect(forced).not.toHaveBeenCalled()
})

test('repeated requests share one deadline instead of piling up timers', () => {
  const request = lockSoon()
  for (let i = 0; i < 10; i++) {
    request('user')
    vi.advanceTimersByTime(1_000)
  }
  expect(vi.getTimerCount()).toBe(1)
  vi.advanceTimersByTime(15_000)
  expect(forced).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})

test('nothing happens while already locked', () => {
  unlocked = false
  lockSoon()('system')
  expect(asked).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
})
