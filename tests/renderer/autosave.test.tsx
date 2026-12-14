// @vitest-environment jsdom
import { act, fireEvent, renderHook } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { VaultData } from '../../src/shared/types'
import { useAutosave } from '../../src/renderer/src/useAutosave'
import { useIdleLock } from '../../src/renderer/src/useIdleLock'
import { demoData, installApi } from './api'

const rename =
  (name: string) =>
  (d: VaultData): VaultData => ({
    ...d,
    projects: d.projects.map((p, i) => (i === 0 ? { ...p, name } : p))
  })

function loaded() {
  const hook = renderHook(() => useAutosave())
  act(() => hook.result.current.load(demoData()))
  return hook
}

test('edits are saved once, 1000 ms after the last change', async () => {
  vi.useFakeTimers()
  const { api } = installApi()
  const { result } = loaded()
  expect(result.current.status).toBe('saved')

  act(() => result.current.update(rename('Перша')))
  act(() => vi.advanceTimersByTime(500))
  act(() => result.current.update(rename('Друга')))
  expect(result.current.status).toBe('draft')
  act(() => vi.advanceTimersByTime(999))
  expect(api.save).not.toHaveBeenCalled()

  await act(async () => vi.advanceTimersByTime(1))
  expect(api.save).toHaveBeenCalledTimes(1)
  expect(api.save.mock.calls[0][0].projects[0].name).toBe('Друга')
  expect(result.current.status).toBe('saved')
})

test('where the user was is saved too, but it does not count as an unsaved edit', async () => {
  vi.useFakeTimers()
  const { api } = installApi()
  const { result } = loaded()
  act(() => result.current.update((d) => ({ ...d, ui: { ...d.ui, overviewHidden: true } })))
  expect(result.current.status).toBe('saved')
  await act(async () => vi.advanceTimersByTime(1000))
  expect(api.save.mock.calls[0][0].ui?.overviewHidden).toBe(true)

  act(() => result.current.update(rename('Змінено')))
  act(() => result.current.update((d) => ({ ...d, ui: { ...d.ui, overviewHidden: undefined } })))
  expect(result.current.status).toBe('draft')
})

test('the text a project had before an edit goes into its history', () => {
  installApi()
  const { result } = loaded()
  const before = demoData().projects[0]
  act(() =>
    result.current.update((d) => ({
      ...d,
      projects: d.projects.map((p, i) => (i === 0 ? { ...p, content: 'новий текст' } : p))
    }))
  )
  expect(result.current.data?.history?.[before.id]).toEqual([
    { at: expect.any(String), content: before.content }
  ])
})

test('flush saves right away and does nothing when there is nothing new', async () => {
  vi.useFakeTimers()
  const { api } = installApi()
  const { result } = loaded()
  await act(() => result.current.flush())
  expect(api.save).not.toHaveBeenCalled()

  act(() => result.current.update(rename('Негайно')))
  await act(() => result.current.flush())
  expect(api.save).toHaveBeenCalledTimes(1)
  await act(async () => vi.advanceTimersByTime(2000))
  expect(api.save).toHaveBeenCalledTimes(1)
})

test('a failed save keeps the edit, shows the error and is retried', async () => {
  const { api } = installApi()
  const { result } = loaded()
  api.save.mockRejectedValueOnce(new Error('disk full'))
  act(() => result.current.update(rename('Невдале')))
  await act(() => expect(result.current.flush()).rejects.toThrow('disk full'))
  expect(result.current.error).toBe('disk full')
  expect(result.current.status).toBe('draft')

  await act(() => result.current.flush())
  expect(api.save).toHaveBeenCalledTimes(2)
  expect(api.save.mock.calls[1][0].projects[0].name).toBe('Невдале')
  expect(result.current.error).toBeNull()
  expect(result.current.status).toBe('saved')
})

test('clearError hides the error and loading drops pending edits', async () => {
  vi.useFakeTimers()
  const { api } = installApi()
  const { result } = loaded()
  api.save.mockRejectedValueOnce(new Error('io'))
  act(() => result.current.update(rename('x')))
  await act(async () => vi.advanceTimersByTime(1000))
  expect(result.current.error).toBe('io')
  act(() => result.current.clearError())
  expect(result.current.error).toBeNull()

  act(() => result.current.load(null))
  await act(() => result.current.flush())
  expect(api.save).toHaveBeenCalledTimes(1)
  expect(result.current.data).toBeNull()
})

test('updates before anything is loaded are ignored', () => {
  vi.useFakeTimers()
  const { api } = installApi()
  const { result } = renderHook(() => useAutosave())
  const fn = vi.fn(rename('x'))
  act(() => result.current.update(fn))
  act(() => vi.advanceTimersByTime(2000))
  expect(fn).not.toHaveBeenCalled()
  expect(api.save).not.toHaveBeenCalled()
})

test('idle lock fires after the timeout and activity restarts it', () => {
  vi.useFakeTimers()
  const onIdle = vi.fn()
  renderHook(() => useIdleLock(1, onIdle))
  vi.advanceTimersByTime(59_999)
  fireEvent.keyDown(window)
  vi.advanceTimersByTime(59_999)
  fireEvent.mouseMove(window)
  vi.advanceTimersByTime(59_999)
  expect(onIdle).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(onIdle).toHaveBeenCalledTimes(1)
})

test('idle lock is off without a timeout and stops on unmount', () => {
  vi.useFakeTimers()
  const onIdle = vi.fn()
  const { rerender, unmount } = renderHook(({ minutes }) => useIdleLock(minutes, onIdle), {
    initialProps: { minutes: null as number | null }
  })
  vi.advanceTimersByTime(10 * 60_000)
  expect(onIdle).not.toHaveBeenCalled()

  rerender({ minutes: 2 })
  unmount()
  vi.advanceTimersByTime(10 * 60_000)
  expect(onIdle).not.toHaveBeenCalled()
})
