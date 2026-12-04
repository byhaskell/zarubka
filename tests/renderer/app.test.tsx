// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from '../../src/renderer/src/App'
import { installApi } from './api'

test('unlock with the password opens the first project in the editor', async () => {
  const { api } = installApi()
  render(<App />)
  const input = await screen.findByPlaceholderText('Майстер-пароль')
  fireEvent.change(input, { target: { value: 'right' } })
  fireEvent.click(screen.getByRole('button', { name: 'Відкрити' }))
  expect(await screen.findByRole('heading', { name: 'Мобільний застосунок' })).toBeTruthy()
  // the editor mounts in an effect, which under load can run after the heading shows
  await waitFor(() =>
    expect(document.querySelector('.cm-content')?.textContent).toContain('зібрати збірку')
  )
  expect(api.unlockWithPassword).toHaveBeenCalledWith('right')
})

test('a wrong password keeps the lock screen', async () => {
  installApi()
  render(<App />)
  fireEvent.change(await screen.findByPlaceholderText('Майстер-пароль'), {
    target: { value: 'nope' }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Відкрити' }))
  await waitFor(() => expect(screen.getByText('Невірний пароль')).toBeTruthy())
})
