// @vitest-environment jsdom
import { act } from '@testing-library/react'
import { expect, test, vi } from 'vitest'

vi.mock('../../src/renderer/src/App', () => ({ default: () => <p>застосунок</p> }))

test('the entry point renders the app into #root', async () => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)
  await act(async () => {
    await import('../../src/renderer/src/main')
  })
  expect(root.textContent).toBe('застосунок')
})
