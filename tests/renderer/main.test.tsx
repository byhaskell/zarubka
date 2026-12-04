// @vitest-environment jsdom
import { act, waitFor } from '@testing-library/react'
import i18n from '../../src/renderer/src/i18n'
import { expect, test, vi } from 'vitest'

vi.mock('../../src/renderer/src/App', () => ({ default: () => <p>застосунок</p> }))

test('the entry point takes the language from main, then renders the app into #root', async () => {
  window.zarubka = { getLanguage: async () => 'en' } as never
  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)
  await act(async () => {
    await import('../../src/renderer/src/main')
  })
  await waitFor(() => expect(root.textContent).toBe('застосунок'))
  expect(document.documentElement.lang).toBe('en')
  expect(i18n.language).toBe('en')
})
