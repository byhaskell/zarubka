// @vitest-environment jsdom
import { act, waitFor } from '@testing-library/react'
import i18n from '../../src/renderer/src/i18n'
import { expect, test, vi } from 'vitest'

vi.mock('../../src/renderer/src/capture/Capture', () => ({ Capture: () => <p>запис</p> }))

test('the capture page takes the language from main, then renders into #root', async () => {
  window.capture = { projects: async () => ({ language: 'en', projects: [] }) } as never
  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)
  await act(async () => {
    await import('../../src/renderer/src/capture/main')
  })
  await waitFor(() => expect(root.textContent).toBe('запис'))
  expect(document.documentElement.lang).toBe('en')
  expect(i18n.language).toBe('en')
})
