// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Capture } from '../../src/renderer/src/capture/Capture'
import type { CaptureApi, CaptureEntry } from '../../src/shared/types'
import type { Language } from '../../src/shared/i18n'

afterEach(cleanup)

const PROJECTS: CaptureEntry[] = [
  { id: 'site', label: 'Сайт' },
  { id: 'app', label: 'Мобільний застосунок' },
  { id: 'design', label: 'Мобільний застосунок › Дизайн' }
]

function setup(projects = PROJECTS, language: Language = 'uk') {
  const api = {
    projects: vi.fn(async () => ({ language, projects })),
    save: vi.fn(async () => {}),
    close: vi.fn(async () => {})
  } satisfies CaptureApi
  window.capture = api
  render(<Capture />)
  return api
}

const textField = (): HTMLInputElement =>
  screen.getByRole('textbox', { name: 'Що записати' }) as HTMLInputElement
const projectField = (): HTMLElement => screen.getByRole('searchbox', { name: 'Проєкт' })
const listed = (): string[] =>
  [...document.querySelectorAll('.switch-list button')].map((b) => b.textContent ?? '')
const current = (): string => document.querySelector('[aria-current="true"]')?.textContent ?? ''

test('Enter adds the line to the first project, the one used last time', async () => {
  const api = setup()
  await waitFor(() => expect(listed()).toHaveLength(3))
  expect(document.activeElement).toBe(textField())
  expect(current()).toBe('Сайт')
  fireEvent.keyDown(textField(), { key: 'Enter' })
  expect(api.save).not.toHaveBeenCalled()
  fireEvent.change(textField(), { target: { value: '- [ ] купити домен' } })
  fireEvent.keyDown(textField(), { key: 'Enter' })
  expect(api.save).toHaveBeenCalledExactlyOnceWith('site', '- [ ] купити домен')
  expect(textField().value).toBe('')
})

test('the project list narrows by words; arrows and clicks pick the project', async () => {
  const api = setup()
  await waitFor(() => expect(listed()).toHaveLength(3))
  fireEvent.change(textField(), { target: { value: 'ідея' } })
  fireEvent.change(projectField(), { target: { value: 'моб дизайн' } })
  expect(listed()).toEqual(['Мобільний застосунок › Дизайн'])
  fireEvent.change(projectField(), { target: { value: 'моб' } })
  fireEvent.keyDown(projectField(), { key: 'ArrowDown' })
  fireEvent.keyDown(projectField(), { key: 'ArrowDown' })
  expect(current()).toBe('Мобільний застосунок › Дизайн')
  fireEvent.keyDown(projectField(), { key: 'ArrowUp' })
  fireEvent.keyDown(projectField(), { key: 'ArrowUp' })
  expect(current()).toBe('Мобільний застосунок')
  fireEvent.keyDown(projectField(), { key: 'Enter' })
  expect(api.save).toHaveBeenLastCalledWith('app', 'ідея')

  fireEvent.change(textField(), { target: { value: 'ідея' } })
  fireEvent.change(projectField(), { target: { value: 'моб' } })
  fireEvent.click(screen.getByRole('button', { name: 'Мобільний застосунок › Дизайн' }))
  expect(document.activeElement).toBe(textField())
  fireEvent.keyDown(textField(), { key: 'Enter' })
  expect(api.save).toHaveBeenLastCalledWith('design', 'ідея')

  fireEvent.change(projectField(), { target: { value: 'немає такого' } })
  expect(screen.getByText('Нічого не знайдено')).toBeTruthy()
  fireEvent.keyDown(projectField(), { key: 'ArrowDown' })
  fireEvent.keyDown(projectField(), { key: 'Enter' })
  expect(api.save).toHaveBeenCalledTimes(2)
  // other keys type as usual
  fireEvent.keyDown(textField(), { key: 'a' })
})

test('Esc closes the window without writing anything', async () => {
  const api = setup()
  await waitFor(() => expect(listed()).toHaveLength(3))
  fireEvent.change(textField(), { target: { value: 'чернетка' } })
  fireEvent.keyDown(textField(), { key: 'Escape' })
  expect(api.close).toHaveBeenCalledOnce()
  expect(api.save).not.toHaveBeenCalled()
  expect(textField().value).toBe('')
})

test('each showing starts afresh with the current projects and language', async () => {
  const api = setup()
  await waitFor(() => expect(listed()).toHaveLength(3))
  fireEvent.change(textField(), { target: { value: 'старе' } })
  fireEvent.change(projectField(), { target: { value: 'сайт' } })
  api.projects.mockResolvedValueOnce({ language: 'en', projects: [PROJECTS[1]] })
  // the window hides when it loses focus, and shows again focused
  await act(async () => {
    window.dispatchEvent(new Event('blur'))
    window.dispatchEvent(new Event('focus'))
  })
  await waitFor(() => expect(listed()).toEqual(['Мобільний застосунок']))
  const field = screen.getByRole('textbox', { name: 'What to write' }) as HTMLInputElement
  expect(field.value).toBe('')
  expect((screen.getByRole('searchbox', { name: 'Project' }) as HTMLInputElement).value).toBe('')
  expect(document.documentElement.lang).toBe('en')
})

test('a focus that comes after the typing started keeps the text', async () => {
  const api = setup()
  await waitFor(() => expect(listed()).toHaveLength(3))
  fireEvent.change(textField(), { target: { value: 'швидко' } })
  await act(async () => {
    window.dispatchEvent(new Event('focus'))
  })
  await waitFor(() => expect(api.projects).toHaveBeenCalledTimes(2))
  expect(textField().value).toBe('швидко')
  fireEvent.keyDown(textField(), { key: 'Enter' })
  expect(api.save).toHaveBeenCalledWith('site', 'швидко')
})

test('with no projects yet it says so', async () => {
  setup([])
  expect(await screen.findByText('Ще немає проєктів.')).toBeTruthy()
})
