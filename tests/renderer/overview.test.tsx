// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Overview } from '../../src/renderer/src/components/Overview'
import i18n from '../../src/renderer/src/i18n'
import type { Project } from '../../src/shared/types'
import { installApi } from './api'

const at = '2026-12-01T10:00:00.000Z'
const mobile: Project = {
  id: 'm',
  name: 'Мобільний застосунок',
  createdAt: at,
  updatedAt: at,
  content: [
    '## Реліз 1.4',
    '- [ ] Оновити іконки @2026-12-13',
    '- [ ] Перевірити push на Android @2026-12-10',
    '- [x] Виправити вхід через Apple',
    '- [ ] Написати changelog @2026-12-20',
    '- [ ] Без дати',
    '',
    'staging #доступи @2026-12-18',
    'login: admin',
    'password: s3cret',
    '2fa: JBSWY3DPEHPK3PXP',
    '',
    'Див. також [[Сервер]]'
  ].join('\n')
}
const server: Project = {
  id: 's',
  name: 'Сервер',
  createdAt: at,
  updatedAt: at,
  content:
    'головний сервер\nдля [[Мобільний застосунок]] #доступи\npassword: [[Мобільний застосунок]]'
}

function setup(project = mobile, collapsed = false) {
  const { api } = installApi()
  const onOpen = vi.fn()
  const onToggle = vi.fn()
  render(
    <Overview
      project={project}
      projects={[mobile, server]}
      collapsed={collapsed}
      onOpen={onOpen}
      onToggle={onToggle}
    />
  )
  return { api, onOpen, onToggle }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 13, 12))
})
afterEach(() => vi.useRealTimers())

const region = (name: string): HTMLElement => screen.getByRole('region', { name })

test('the outline shows each heading with its task progress and jumps to it', () => {
  const { onOpen } = setup()
  const toc = within(region('Зміст'))
  expect(toc.getByRole('button', { name: /Реліз 1.4/ }).textContent).toContain('1 з 5')
  fireEvent.click(toc.getByRole('button', { name: /Реліз 1.4/ }))
  expect(onOpen).toHaveBeenCalledWith('m', 0)
})

test('open tasks go by date: overdue first and marked, then today, later, undated', () => {
  const { onOpen } = setup()
  const tasks = within(region('Задачі'))
  const items = tasks.getAllByRole('button').map((b) => b.textContent)
  expect(items).toEqual([
    'Перевірити push на Android10.12прострочено на 3 дн.',
    'Оновити іконки13.12сьогодні',
    'Написати changelog20.12через 7 дн.',
    'Без дати'
  ])
  expect(tasks.getByText('прострочено: 1')).toBeTruthy()
  expect(tasks.getByText('Виконано: 1')).toBeTruthy()
  fireEvent.click(tasks.getAllByRole('button')[0])
  expect(onOpen).toHaveBeenCalledWith('m', 2)
})

test('secrets show the block with its expiry and masked fields; copy gives the value or the 2FA code', async () => {
  const { api, onOpen } = setup()
  const secrets = within(region('Доступи'))
  expect(secrets.getByText('спливає 18.12')).toBeTruthy()
  expect(region('Доступи').textContent).not.toContain('s3cret')
  expect(region('Доступи').textContent).not.toContain('admin')
  const copy = secrets.getAllByRole('button', { name: 'Скопіювати значення' })
  await act(async () => fireEvent.click(copy[1]))
  expect(api.copySecret).toHaveBeenLastCalledWith('s3cret')
  expect(copy[1].textContent).toBe('✓')
  fireEvent.click(copy[2])
  // the code is computed by WebCrypto, which takes longer than a tick
  await waitFor(() =>
    expect(api.copySecret).toHaveBeenLastCalledWith(expect.stringMatching(/^\d{6}$/))
  )
  fireEvent.click(secrets.getByRole('button', { name: /staging/ }))
  expect(onOpen).toHaveBeenCalledWith('m', 7)
})

test('a failed copy says so, then the button comes back', async () => {
  const { api } = setup()
  api.copySecret.mockRejectedValueOnce(new Error('clipboard'))
  const copy = within(region('Доступи')).getAllByRole('button', { name: 'Скопіювати значення' })
  await act(async () => fireEvent.click(copy[0]))
  expect(copy[0].textContent).toBe('!')
  await waitFor(() => expect(copy[0].textContent).toBe('⧉'), { timeout: 2000 })
})

test('links out and links in open their project; values in secret blocks stay hidden', () => {
  const { onOpen } = setup()
  const links = within(region('Посилання'))
  fireEvent.click(links.getByRole('button', { name: /Сервер.*р\. 13/ }))
  expect(onOpen).toHaveBeenLastCalledWith('s', null)
  const mentions = links.getAllByRole('button', { name: /^Сервер/ }).slice(1)
  expect(mentions.map((b) => b.textContent)).toEqual([
    'Сервердля [[Мобільний застосунок]] #доступи',
    'Серверpassword: ••••••••'
  ])
  fireEvent.click(mentions[0])
  expect(onOpen).toHaveBeenLastCalledWith('s', 1)
})

test('a project with nothing to show says what will appear; the panel collapses', () => {
  const { onToggle } = setup({ ...mobile, id: 'n', name: 'Нове', content: 'просто текст' })
  expect(screen.getByText(/Тут з'являться зміст, задачі, доступи й посилання/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Згорнути огляд' }))
  expect(onToggle).toHaveBeenCalled()
})

test('collapsed, it is a strip with the overdue and expiring counts that opens again', () => {
  const { onToggle } = setup(mobile, true)
  expect(screen.queryByRole('region', { name: 'Задачі' })).toBeNull()
  const open = screen.getByRole('button', { name: 'Показати огляд' })
  expect(screen.getByTitle('Прострочені задачі').textContent).toBe('1')
  expect(screen.getByTitle('Доступи, що спливають').textContent).toBe('1')
  fireEvent.click(open)
  expect(onToggle).toHaveBeenCalled()
})

test('the panel follows the interface language', async () => {
  setup()
  await act(() => i18n.changeLanguage('en'))
  expect(screen.getByRole('region', { name: 'Tasks' })).toBeTruthy()
  expect(screen.getByText('overdue by 3 d')).toBeTruthy()
})

test('an expired or distant secret says so; a block without a name is untitled', () => {
  const vault = {
    ...mobile,
    content: '#доступи @2026-12-01\nk: v\n\nдалеко #secrets @2027-05-01\nk: v'
  }
  setup(vault)
  const secrets = within(region('Доступи'))
  expect(secrets.getByText('сплив 01.12')).toBeTruthy()
  expect(secrets.getByText('до 01.05')).toBeTruthy()
  expect(secrets.getByText('Без назви')).toBeTruthy()
})

test('collapsed with nothing overdue or expiring, the strip carries no counts', () => {
  setup({ ...mobile, id: 'n', content: '- [ ] просто' }, true)
  expect(screen.queryByTitle('Прострочені задачі')).toBeNull()
  expect(screen.queryByTitle('Доступи, що спливають')).toBeNull()
})
