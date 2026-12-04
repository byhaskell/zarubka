import { act, screen } from '@testing-library/react'
import { expect } from 'vitest'
import i18n from '../../src/renderer/src/i18n'

/** A message already on screen is retold in the language the person switches to. */
export async function expectFollowsLanguage(uk: string, en: string): Promise<void> {
  await act(async () => {
    await i18n.changeLanguage('en')
  })
  expect(screen.getByText(en)).toBeTruthy()
  await act(async () => {
    await i18n.changeLanguage('uk')
  })
  expect(screen.getByText(uk)).toBeTruthy()
}
