// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from '../../src/renderer/src/App'
import { installApi } from './api'

const languageSwitch = (name = 'Мова'): HTMLElement => screen.getByRole('group', { name })
const pressed = (group: HTMLElement): string[] =>
  within(group)
    .getAllByRole('button')
    .filter((b) => b.getAttribute('aria-pressed') === 'true')
    .map((b) => b.textContent ?? '')

test('the lock screen switches the language at once and remembers it in main', async () => {
  const { api } = installApi()
  render(<App />)
  // the loading frame has a switch too; wait for the lock screen that replaces it
  await screen.findByPlaceholderText('Майстер-пароль')
  const group = languageSwitch()
  expect(pressed(group)).toEqual(['УКР'])
  fireEvent.click(within(group).getByRole('button', { name: 'ENG' }))
  await waitFor(() => expect(pressed(languageSwitch('Language'))).toEqual(['ENG']))
  expect(api.setLanguage).toHaveBeenCalledWith('en')
  expect(document.documentElement.lang).toBe('en')
  fireEvent.click(within(languageSwitch('Language')).getByRole('button', { name: 'ENG' }))
  expect(api.setLanguage).toHaveBeenCalledOnce()
})

test('the setup screen has the switch too', async () => {
  installApi({ vault: 'new' })
  render(<App />)
  await waitFor(() => expect(languageSwitch()).toBeTruthy())
})

test('the sidebar has the switch once the vault is open', async () => {
  installApi()
  render(<App />)
  fireEvent.change(await screen.findByPlaceholderText('Майстер-пароль'), {
    target: { value: 'right' }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Відкрити' }))
  const sidebar = await screen.findByRole('navigation')
  expect(within(sidebar).getByRole('group', { name: 'Мова' })).toBeTruthy()
})

test('each language shows its flag as a picture beside the label', async () => {
  installApi()
  render(<App />)
  await screen.findByPlaceholderText('Майстер-пароль')
  const group = languageSwitch()
  for (const name of ['УКР', 'ENG']) {
    const flag = within(group).getByRole('button', { name }).querySelector('svg.flag')
    expect(flag?.getAttribute('aria-hidden')).toBe('true')
  }
  const colors = (name: string): string[] =>
    [...within(group).getByRole('button', { name }).querySelectorAll('[fill]')].map(
      (el) => el.getAttribute('fill') ?? ''
    )
  expect(colors('УКР')).toEqual(['#0057b7', '#ffd700'])
  expect(colors('ENG')).toContain('#012169')
})

test('each language name is marked with its own language for screen readers', async () => {
  installApi()
  render(<App />)
  await screen.findByPlaceholderText('Майстер-пароль')
  const group = languageSwitch()
  expect(within(group).getByRole('button', { name: 'УКР' }).getAttribute('lang')).toBe('uk')
  expect(within(group).getByRole('button', { name: 'ENG' }).getAttribute('lang')).toBe('en')
})

test('when main cannot save the choice, the language stays as it was', async () => {
  const { api } = installApi()
  api.setLanguage.mockRejectedValueOnce(new Error('disk full'))
  render(<App />)
  await screen.findByPlaceholderText('Майстер-пароль')
  fireEvent.click(within(languageSwitch()).getByRole('button', { name: 'ENG' }))
  await waitFor(() => expect(api.setLanguage).toHaveBeenCalledWith('en'))
  await new Promise((r) => setTimeout(r, 0))
  expect(pressed(languageSwitch())).toEqual(['УКР'])
})
