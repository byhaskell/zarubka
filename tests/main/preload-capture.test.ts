import { expect, test, vi } from 'vitest'
import type { CaptureApi } from '../../src/shared/types'

const exposed = new Map<string, unknown>()
const invoke = vi.fn(async (..._args: unknown[]) => 'result')

vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: (key: string, api: unknown) => exposed.set(key, api) },
  ipcRenderer: { invoke }
}))

await import('../../src/preload/capture')
const api = exposed.get('capture') as CaptureApi

test('the capture window gets only its three calls, each on its own channel', async () => {
  expect([...exposed.keys()]).toEqual(['capture'])
  expect(Object.keys(api).sort()).toEqual(['close', 'projects', 'save'])
  for (const name of ['projects', 'save', 'close'] as const) {
    invoke.mockClear()
    expect(await (api[name] as (...args: unknown[]) => Promise<unknown>)('a', 2)).toBe('result')
    expect(invoke).toHaveBeenCalledExactlyOnceWith(`capture:${name}`, 'a', 2)
  }
})
