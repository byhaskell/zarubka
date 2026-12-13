// @vitest-environment jsdom
import { EditorView } from '@codemirror/view'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { Workspace } from '../../src/renderer/src/Workspace'
import type { Project, VaultData } from '../../src/shared/types'
import { emptyVaultData, MAX_NAME_CHARS } from '../../src/shared/types'
import { demoData, installApi } from './api'
import { expectFollowsLanguage } from './language'

const screenshot = vi.hoisted(() => ({ toAttachment: vi.fn() }))
vi.mock('../../src/renderer/src/screenshot', async (original) => ({
  ...(await original<typeof import('../../src/renderer/src/screenshot')>()),
  toAttachment: screenshot.toAttachment
}))

// jsdom does not implement scrolling
Element.prototype.scrollIntoView = () => {}

afterEach(() => {
  vi.unstubAllGlobals()
})

type Store = { data: VaultData }

type HarnessProps = {
  store: Store
  flush: () => Promise<void>
  onLock: () => void
  openRequest?: { id: string } | null
  saveError?: string | null
  saveStatus?: 'saved' | 'draft'
}

/** Keeps the vault in state so `update` re-renders, and exposes the latest data to the test. */
function Harness(props: HarnessProps): React.JSX.Element {
  const [data, setData] = useState(props.store.data)
  props.store.data = data
  return (
    <Workspace
      data={data}
      update={(fn) => setData(fn)}
      flush={props.flush}
      saveError={props.saveError ?? null}
      saveStatus={props.saveStatus ?? 'saved'}
      openRequest={props.openRequest ?? null}
      onLock={props.onLock}
    />
  )
}

function setup(data: VaultData = demoData(), extra: Partial<HarnessProps> = {}) {
  const { api } = installApi({}, data)
  const store: Store = { data }
  const flush = vi.fn(async () => {})
  const onLock = vi.fn()
  const props = { store, flush, onLock, ...extra }
  const utils = render(<Harness {...props} />)
  const rerender = (next: Partial<HarnessProps>): void =>
    utils.rerender(<Harness {...props} {...next} />)
  return { api, store, flush, onLock, rerender, unmount: utils.unmount }
}

const sidebar = () => within(document.querySelector('nav.sidebar') as HTMLElement)
const heading = (): string => screen.getByRole('heading', { level: 1 }).textContent ?? ''
const project = (store: Store, id: string) => store.data.projects.find((p) => p.id === id)
const openMenu = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name: `Дії з проєктом ${name}` }))
}
/** Answers the app's own confirmation dialog, asked with exactly this question. */
const answer = (question: string, button: string): void => {
  fireEvent.click(
    within(screen.getByRole('dialog', { name: question })).getByRole('button', { name: button })
  )
}

test('opens the first project with the saved status', () => {
  setup()
  expect(heading()).toBe('Мобільний застосунок')
  expect(screen.getByText('Збережено')).toBeTruthy()
  expect(document.querySelector('.cm-content')?.textContent).toContain('зібрати збірку')
  expect(screen.queryByRole('alert')).toBeNull()
})

test('a sidebar click opens another project and marks it active', () => {
  const { flush } = setup()
  const site = sidebar().getByRole('button', { name: 'Сайт' })
  fireEvent.click(site)
  expect(flush).toHaveBeenCalled()
  expect(heading()).toBe('Сайт')
  expect(document.querySelector('.cm-content')?.textContent).toBe('оновити портфоліо')
  expect(site.closest('li')?.className).toBe('active')
})

test('shows the draft status and the save error banner', () => {
  setup(demoData(), { saveStatus: 'draft', saveError: 'диск заповнений' })
  expect(screen.getByText('Чернетка')).toBeTruthy()
  expect(screen.getByRole('alert').textContent).toContain(
    'Не вдалося зберегти зміни: диск заповнений.'
  )
})

test('an empty vault starts on the task list with a hint', () => {
  setup(emptyVaultData())
  expect(heading()).toBe('Задачі')
  expect(
    screen.getByText('Невиконаних задач немає. Задача — рядок, що починається з «- [ ]».')
  ).toBeTruthy()
  expect(screen.getByText('Створіть перший проєкт або імпортуйте наявні файли.')).toBeTruthy()
  fireEvent.keyDown(window, { code: 'KeyK', metaKey: true })
  expect(within(screen.getByRole('dialog')).getByText('Нічого не знайдено')).toBeTruthy()
})

test('an open request picks the project, now and later', () => {
  const { rerender } = setup(demoData(), { openRequest: { id: 'site' } })
  expect(heading()).toBe('Сайт')
  rerender({ openRequest: { id: 'design' } })
  expect(heading()).toBe('Дизайн')
  rerender({ openRequest: { id: 'missing' } })
  expect(heading()).toBe('Дизайн')
  rerender({ openRequest: null })
  expect(heading()).toBe('Дизайн')
})

test('an open request for a missing project falls back to the task list', () => {
  setup(demoData(), { openRequest: { id: 'missing' } })
  expect(heading()).toBe('Задачі')
})

test('typing in the editor saves the project content', () => {
  const { store } = setup()
  const view = EditorView.findFromDOM(document.querySelector('.cm-editor') as HTMLElement)
  act(() => view?.dispatch({ changes: { from: 0, insert: 'нове ' } }))
  expect(project(store, 'app')?.content.startsWith('нове ## Зустріч')).toBe(true)
  expect(project(store, 'app')?.updatedAt).not.toBe('2026-12-01T10:00:00.000Z')
})

test('the task list toggles tasks and switches between undone and done', () => {
  const { store, flush } = setup()
  fireEvent.click(sidebar().getByRole('button', { name: /Задачі/ }))
  expect(flush).toHaveBeenCalled()
  expect(heading()).toBe('Задачі')
  expect(screen.getByText('Мобільний застосунок › Дизайн, рядок 1')).toBeTruthy()
  expect(screen.getByText('- [ ] темна тема')).toBeTruthy()

  const boxes = screen.getAllByRole('checkbox', { name: 'Виконано' })
  expect(boxes).toHaveLength(2)
  fireEvent.click(boxes[0])
  expect(project(store, 'app')?.content.split('\n')[1]).toBe('- [x] зібрати збірку')
  expect(screen.queryByText('- [ ] зібрати збірку')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Виконані' }))
  expect(screen.getByText('- [x] надіслати кошторис')).toBeTruthy()
  const done = screen.getAllByRole('checkbox', { name: 'Виконано' }) as HTMLInputElement[]
  expect(done.every((box) => box.checked)).toBe(true)
  fireEvent.click(done[0])
  expect(project(store, 'app')?.content.split('\n')[1]).toBe('- [ ] зібрати збірку')

  fireEvent.click(screen.getByRole('button', { name: 'Невиконані' }))
  expect(screen.getByText('- [ ] зібрати збірку')).toBeTruthy()
})

test('an empty done list explains itself', () => {
  const data = emptyVaultData()
  setup(data)
  fireEvent.click(screen.getByRole('button', { name: 'Виконані' }))
  expect(screen.getByText('Виконаних задач ще немає.')).toBeTruthy()
})

test('opening a result jumps to its line in the project', () => {
  setup()
  fireEvent.click(sidebar().getByRole('button', { name: /Задачі/ }))
  fireEvent.click(screen.getByText('- [ ] темна тема'))
  expect(heading()).toBe('Дизайн')
  expect(document.querySelector('.zr-flash')?.textContent).toBe('- [ ] темна тема')
})

test('the tag view lists tagged blocks with masked secrets', () => {
  setup()
  fireEvent.click(sidebar().getByRole('button', { name: /доступи/ }))
  expect(heading()).toBe('#доступи')
  expect(screen.getByText('Мобільний застосунок, рядок 5, ще 2 нижче')).toBeTruthy()
  expect(screen.getByText('staging #доступи')).toBeTruthy()
  expect(screen.queryByRole('checkbox')).toBeNull()

  fireEvent.click(screen.getByText('staging #доступи'))
  expect(heading()).toBe('Мобільний застосунок')
})

test('a styled tag without lines and an unstyled tag both appear in the sidebar', () => {
  const data = demoData()
  data.tags.push({ name: 'робота', icon: '🛠', color: '' })
  data.projects[2].content = 'макет #дизайн'
  setup(data)
  const unstyled = sidebar().getByRole('button', { name: /дизайн/ })
  expect(unstyled.querySelector('.tag-icon')?.textContent).toBe('#')
  fireEvent.click(sidebar().getByRole('button', { name: /робота/ }))
  expect(heading()).toBe('#робота')
  expect(screen.getByText('Рядків з тегом #робота поки немає.')).toBeTruthy()
})

test('search lists matching lines with secrets masked', () => {
  setup()
  const input = screen.getByPlaceholderText('Пошук у всіх проєктах')
  fireEvent.change(input, { target: { value: 'password' } })
  expect(heading()).toBe('Пошук: password')
  expect([...document.querySelectorAll('.result-text')].map((r) => r.textContent)).toEqual([
    'password: ••••••••'
  ])

  fireEvent.change(input, { target: { value: 'нема такого' } })
  expect(screen.getByText('Нічого не знайдено.')).toBeTruthy()

  fireEvent.change(input, { target: { value: '   ' } })
  expect(heading()).toBe('Пошук: нема такого')
})

test('the trash restores a project and deletes forever only after confirmation', () => {
  const data = demoData()
  data.trash?.push({
    project: {
      id: 'arch',
      name: 'Архів',
      content: '',
      createdAt: '2026-11-01T10:00:00.000Z',
      updatedAt: '2026-11-01T10:00:00.000Z'
    },
    deletedAt: '2026-11-20T10:00:00.000Z'
  })
  const { store } = setup(data)
  fireEvent.click(sidebar().getByRole('button', { name: /Кошик/ }))
  expect(heading()).toBe('Кошик')
  expect(screen.getByText(/Видалено 20 листопада\. Зникне через 30 днів/)).toBeTruthy()

  const row = (name: string) => within(screen.getByText(name).closest('li') as HTMLElement)
  fireEvent.click(row('Старе').getByRole('button', { name: 'Відновити' }))
  expect(sidebar().getByRole('button', { name: 'Старе' })).toBeTruthy()
  expect(store.data.trash?.map((e) => e.project.id)).toEqual(['arch'])

  const forever = 'Видалити «Архів» назавжди? Відновити вже не вийде.'
  fireEvent.click(row('Архів').getByRole('button', { name: 'Видалити назавжди' }))
  answer(forever, 'Скасувати')
  expect(store.data.trash).toHaveLength(1)
  expect(screen.queryByRole('dialog')).toBeNull()

  fireEvent.click(row('Архів').getByRole('button', { name: 'Видалити назавжди' }))
  answer(forever, 'Видалити назавжди')
  expect(store.data.trash).toHaveLength(0)
  expect(screen.getByText('Кошик порожній.')).toBeTruthy()
  expect(sidebar().queryByRole('button', { name: /Кошик/ })).toBeNull()
})

function withTwoInTrash(): VaultData {
  const data = demoData()
  data.trash?.push({
    project: {
      id: 'arch',
      name: 'Архів',
      content: '',
      createdAt: '2026-11-01T10:00:00.000Z',
      updatedAt: '2026-11-01T10:00:00.000Z'
    },
    deletedAt: '2026-11-20T10:00:00.000Z'
  })
  return data
}
const emptyAll = 'Видалити все з кошика назавжди (2)? Відновити вже не вийде.'

test('the trash page empties the whole trash after confirmation', () => {
  const { store } = setup(withTwoInTrash())
  fireEvent.click(sidebar().getByRole('button', { name: /Кошик/ }))
  const page = () =>
    within(screen.getByRole('heading', { name: 'Кошик' }).closest('section') as HTMLElement)

  fireEvent.click(page().getByRole('button', { name: 'Очистити кошик' }))
  answer(emptyAll, 'Скасувати')
  expect(store.data.trash).toHaveLength(2)

  fireEvent.click(page().getByRole('button', { name: 'Очистити кошик' }))
  answer(emptyAll, 'Очистити кошик')
  expect(store.data.trash).toHaveLength(0)
  expect(screen.getByText('Кошик порожній.')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Очистити кошик' })).toBeNull()
})

test('the sidebar empties the trash without opening it', () => {
  const { store } = setup(withTwoInTrash())
  fireEvent.click(sidebar().getByRole('button', { name: 'Очистити кошик' }))
  answer(emptyAll, 'Скасувати')
  expect(store.data.trash).toHaveLength(2)

  fireEvent.click(sidebar().getByRole('button', { name: 'Очистити кошик' }))
  answer(emptyAll, 'Очистити кошик')
  expect(store.data.trash).toHaveLength(0)
  expect(sidebar().queryByRole('button', { name: /Кошик/ })).toBeNull()
  expect(heading()).toBe('Мобільний застосунок')
})

test('deleting the open project moves it with its subprojects to the trash', () => {
  const { store } = setup()
  openMenu('Мобільний застосунок')
  fireEvent.click(screen.getByRole('menuitem', { name: 'Видалити' }))
  answer(
    'Видалити «Мобільний застосунок» разом із субпроєктами (1)? Його можна відновити з кошика протягом 30 днів.',
    'Видалити'
  )
  expect(store.data.projects.map((p) => p.id)).toEqual(['site'])
  expect(heading()).toBe('Задачі')

  fireEvent.click(sidebar().getByRole('button', { name: /Кошик/ }))
  expect(screen.getByText(/разом із субпроєктами: 1\./)).toBeTruthy()
})

test('deleting the parent of the open subproject leaves the project view', () => {
  setup(demoData(), { openRequest: { id: 'design' } })
  openMenu('Мобільний застосунок')
  fireEvent.click(screen.getByRole('menuitem', { name: 'Видалити' }))
  answer(
    'Видалити «Мобільний застосунок» разом із субпроєктами (1)? Його можна відновити з кошика протягом 30 днів.',
    'Видалити'
  )
  expect(heading()).toBe('Задачі')
})

test('deleting another project keeps the open one; a cancelled delete changes nothing', () => {
  const { store } = setup()
  const question = 'Видалити «Сайт»? Його можна відновити з кошика протягом 30 днів.'
  openMenu('Сайт')
  fireEvent.click(screen.getByRole('menuitem', { name: 'Видалити' }))
  expect(screen.queryByRole('menu')).toBeNull()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(store.data.projects).toHaveLength(3)
  expect(screen.queryByRole('dialog')).toBeNull()

  openMenu('Сайт')
  fireEvent.click(screen.getByRole('menuitem', { name: 'Видалити' }))
  answer(question, 'Видалити')
  expect(project(store, 'site')).toBeUndefined()
  expect(heading()).toBe('Мобільний застосунок')
})

test('creating a project opens it with its name ready to edit', () => {
  const { store } = setup()
  fireEvent.click(screen.getByTitle('Новий проєкт'))
  expect(heading()).toBe('Новий проєкт')
  const input = screen.getByRole('textbox', { name: 'Назва проєкту' }) as HTMLInputElement
  expect(document.activeElement).toBe(input)
  expect(input.value).toBe('Новий проєкт')
  // main rejects a save with a longer name, so the input must stop there
  expect(input.maxLength).toBe(MAX_NAME_CHARS)
  fireEvent.change(input, { target: { value: '  Нотатки  ' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(heading()).toBe('Нотатки')
  expect(store.data.projects.at(-1)?.name).toBe('Нотатки')
})

test('new project names do not repeat', () => {
  const { store } = setup()
  fireEvent.click(screen.getByTitle('Новий проєкт'))
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Назва проєкту' }), { key: 'Escape' })
  fireEvent.click(screen.getByTitle('Новий проєкт'))
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Назва проєкту' }), { key: 'Escape' })
  fireEvent.click(screen.getByTitle('Новий проєкт'))
  expect(store.data.projects.slice(3).map((p) => p.name)).toEqual([
    'Новий проєкт',
    'Новий проєкт 2',
    'Новий проєкт 3'
  ])
})

test('double click renames a project; blur commits, Escape and a blank name do not', () => {
  const { store } = setup()
  fireEvent.doubleClick(sidebar().getByRole('button', { name: 'Сайт' }))
  let input = screen.getByRole('textbox', { name: 'Назва проєкту' })
  fireEvent.change(input, { target: { value: 'Інше' } })
  fireEvent.keyDown(input, { key: 'Escape' })
  expect(project(store, 'site')?.name).toBe('Сайт')

  fireEvent.doubleClick(sidebar().getByRole('button', { name: 'Сайт' }))
  input = screen.getByRole('textbox', { name: 'Назва проєкту' })
  fireEvent.change(input, { target: { value: '   ' } })
  fireEvent.blur(input)
  expect(project(store, 'site')?.name).toBe('Сайт')

  fireEvent.doubleClick(sidebar().getByRole('button', { name: 'Сайт' }))
  input = screen.getByRole('textbox', { name: 'Назва проєкту' })
  fireEvent.change(input, { target: { value: 'Лендинг' } })
  fireEvent.blur(input)
  expect(project(store, 'site')?.name).toBe('Лендинг')
  expect(sidebar().getByRole('button', { name: 'Лендинг' })).toBeTruthy()
})

test('the project menu renames a project', () => {
  const { store } = setup()
  openMenu('Сайт')
  fireEvent.click(screen.getByRole('menuitem', { name: 'Перейменувати' }))
  expect(screen.queryByRole('menu')).toBeNull()
  const input = screen.getByRole('textbox', { name: 'Назва проєкту' })
  fireEvent.change(input, { target: { value: 'Блог' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(project(store, 'site')?.name).toBe('Блог')
})

test('the project menu creates a subproject', () => {
  const { store } = setup()
  openMenu('Сайт')
  fireEvent.click(screen.getByRole('menuitem', { name: 'Новий субпроєкт' }))
  const created = store.data.projects.at(-1)
  expect(created?.parentId).toBe('site')
  expect(heading()).toBe('Новий проєкт')
  const input = screen.getByRole('textbox', { name: 'Назва проєкту' })
  expect(input.closest('li')?.className).toBe('child')
})

test('a subproject menu has no subproject item and can move to the top level', () => {
  const { store } = setup()
  openMenu('Дизайн')
  expect(screen.queryByRole('menuitem', { name: 'Новий субпроєкт' })).toBeNull()
  fireEvent.click(screen.getByRole('menuitem', { name: 'Перемістити в…' }))
  expect(screen.getByText('Перемістити «Дизайн» в…')).toBeTruthy()
  const targets = screen.getAllByRole('menuitem').map((b) => b.textContent)
  expect(targets).toEqual(['На верхній рівень', 'Сайт'])
  fireEvent.click(screen.getByRole('menuitem', { name: 'На верхній рівень' }))
  expect(project(store, 'design')?.parentId).toBeUndefined()
  expect(screen.queryByRole('menu')).toBeNull()
})

test('a project moves under another one', () => {
  const { store } = setup()
  openMenu('Сайт')
  fireEvent.click(screen.getByRole('menuitem', { name: 'Перемістити в…' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Мобільний застосунок' }))
  expect(project(store, 'site')?.parentId).toBe('app')
  expect(sidebar().getByRole('button', { name: 'Сайт' }).closest('li')?.className).toBe('child')
})

test('a project with subprojects cannot be moved', () => {
  setup()
  openMenu('Мобільний застосунок')
  const move = screen.getByRole('menuitem', { name: 'Перемістити в…' }) as HTMLButtonElement
  expect(move.disabled).toBe(true)
  expect(move.title).toBe('Проєкт із субпроєктами не можна вкласти в інший')
})

test('a lone project has nowhere to move', () => {
  const data = emptyVaultData()
  data.projects.push({
    id: 'solo',
    name: 'Єдиний',
    content: '',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z'
  })
  setup(data)
  openMenu('Єдиний')
  fireEvent.click(screen.getByRole('menuitem', { name: 'Перемістити в…' }))
  expect(screen.getByText('Немає куди перемістити')).toBeTruthy()
})

test('the project menu closes on Escape and on a click outside', async () => {
  setup()
  openMenu('Сайт')
  fireEvent.keyDown(document, { key: 'a' })
  expect(screen.getByRole('menu')).toBeTruthy()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('menu')).toBeNull()

  openMenu('Сайт')
  // the outside listener is attached on the next tick
  await act(() => new Promise((resolve) => setTimeout(resolve)))
  fireEvent.mouseDown(screen.getByRole('menu'))
  expect(screen.getByRole('menu')).toBeTruthy()
  fireEvent.mouseDown(document.body)
  expect(screen.queryByRole('menu')).toBeNull()
})

test('a failed save does not stop switching views', async () => {
  const flush = vi.fn(async () => {
    throw new Error('disk full')
  })
  setup(demoData(), { flush })
  fireEvent.click(sidebar().getByRole('button', { name: /Задачі/ }))
  expect(heading()).toBe('Задачі')
  await waitFor(() => expect(flush).toHaveBeenCalled())
})

test('export opens from the project menu, the header and the settings backup', () => {
  setup()
  openMenu('Сайт')
  fireEvent.click(screen.getByRole('menuitem', { name: 'Експорт…' }))
  expect(screen.getByRole('dialog', { name: 'Експорт «Сайт»' })).toBeTruthy()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Експорт…' }))
  expect(screen.getByRole('dialog', { name: 'Експорт «Мобільний застосунок»' })).toBeTruthy()
  fireEvent.keyDown(document, { key: 'Escape' })

  fireEvent.click(screen.getByRole('button', { name: 'Налаштування' }))
  expect(heading()).toBe('Налаштування')
  fireEvent.click(screen.getByRole('button', { name: 'Бекап усіх проєктів…' }))
  expect(screen.getByRole('dialog', { name: 'Бекап усіх проєктів' })).toBeTruthy()
})

test('the footer opens import and locks', () => {
  const { onLock } = setup()
  fireEvent.click(screen.getByRole('button', { name: 'Імпорт' }))
  expect(screen.getByRole('dialog', { name: 'Імпорт' })).toBeTruthy()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Заблокувати' }))
  expect(onLock).toHaveBeenCalledOnce()
})

test('Cmd+K opens the quick switch and the arrows pick a project', () => {
  setup()
  fireEvent.keyDown(window, { code: 'KeyK' })
  expect(screen.queryByRole('dialog')).toBeNull()

  fireEvent.keyDown(window, { code: 'KeyK', metaKey: true })
  const dialog = within(screen.getByRole('dialog', { name: 'Перейти до проєкту' }))
  const input = dialog.getByPlaceholderText('Назва проєкту')
  expect(document.activeElement).toBe(input)
  const current = () => dialog.getByRole('button', { current: true }).textContent
  expect(dialog.getAllByRole('button').map((b) => b.textContent)).toEqual([
    'Мобільний застосунок',
    'Мобільний застосунок › Дизайн',
    'Сайт'
  ])
  expect(current()).toBe('Мобільний застосунок')
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  expect(current()).toBe('Сайт')
  fireEvent.keyDown(input, { key: 'ArrowUp' })
  fireEvent.keyDown(input, { key: 'ArrowUp' })
  fireEvent.keyDown(input, { key: 'ArrowUp' })
  expect(current()).toBe('Мобільний застосунок')
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(heading()).toBe('Дизайн')
})

test('a pinned project leads the sidebar with a pin until it is unpinned', () => {
  const { store } = setup()
  const names = () =>
    sidebar()
      .getAllByRole('button', { name: /^Дії з проєктом / })
      .map((b) => b.getAttribute('aria-label')?.replace('Дії з проєктом ', ''))
  expect(names()).toEqual(['Мобільний застосунок', 'Дизайн', 'Сайт'])

  openMenu('Сайт')
  fireEvent.click(screen.getByRole('menuitem', { name: 'Закріпити' }))
  expect(project(store, 'site')?.pinned).toBe(true)
  expect(names()).toEqual(['Сайт', 'Мобільний застосунок', 'Дизайн'])
  expect(sidebar().getByRole('button', { name: 'Сайт' }).textContent).toBe('📌Сайт')

  openMenu('Сайт')
  fireEvent.click(screen.getByRole('menuitem', { name: 'Відкріпити' }))
  expect(project(store, 'site')?.pinned).toBeUndefined()
  expect(names()).toEqual(['Мобільний застосунок', 'Дизайн', 'Сайт'])
})

test('Cmd+K lists the recently opened projects first, the open one aside', () => {
  const { store } = setup()
  fireEvent.click(sidebar().getByRole('button', { name: 'Сайт' }))
  fireEvent.click(sidebar().getByRole('button', { name: 'Дизайн' }))
  expect(store.data.ui?.recent).toEqual(['design', 'site', 'app'])

  fireEvent.keyDown(window, { code: 'KeyK', metaKey: true })
  const dialog = within(screen.getByRole('dialog', { name: 'Перейти до проєкту' }))
  expect(dialog.getAllByRole('button').map((b) => b.textContent)).toEqual([
    'Сайт',
    'Мобільний застосунок',
    'Мобільний застосунок › Дизайн'
  ])
})

test('Ctrl+K filters projects and a click opens one', () => {
  setup()
  fireEvent.keyDown(window, { code: 'KeyK', ctrlKey: true })
  const dialog = within(screen.getByRole('dialog', { name: 'Перейти до проєкту' }))
  const input = dialog.getByPlaceholderText('Назва проєкту')
  fireEvent.change(input, { target: { value: 'немає' } })
  expect(dialog.getByText('Нічого не знайдено')).toBeTruthy()
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(screen.getByRole('dialog')).toBeTruthy()

  fireEvent.change(input, { target: { value: ' САЙ ' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Сайт' }))
  expect(heading()).toBe('Сайт')
})

test('the quick switch closes on Escape and on the backdrop', () => {
  setup()
  fireEvent.keyDown(window, { code: 'KeyK', metaKey: true })
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()

  fireEvent.keyDown(window, { code: 'KeyK', metaKey: true })
  fireEvent.mouseDown(screen.getByRole('button', { name: 'Закрити' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(heading()).toBe('Мобільний застосунок')
})

test('Cmd+K does not replace an open dialog', async () => {
  setup()
  fireEvent.click(screen.getByRole('button', { name: 'Імпорт' }))
  fireEvent.keyDown(window, { code: 'KeyK', metaKey: true })
  await waitFor(() => expect(screen.getByRole('dialog', { name: 'Імпорт' })).toBeTruthy())
  expect(screen.queryByRole('dialog', { name: 'Перейти до проєкту' })).toBeNull()
})

const ID = '0123456789abcdef'

function pasteImage(): void {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  const file = new File([new Uint8Array(4)], 'shot.png', { type: 'image/png' })
  Object.defineProperty(event, 'clipboardData', {
    value: { types: ['Files'], files: [file], getData: () => '' }
  })
  act(() => {
    document.querySelector('.cm-content')?.dispatchEvent(event)
  })
}

test('a pasted screenshot is stored in attachments and referenced in the note', async () => {
  screenshot.toAttachment.mockResolvedValueOnce({ id: ID, base64: 'AAAA' })
  const { store } = setup()
  pasteImage()
  await waitFor(() => expect(project(store, 'app')?.content).toContain(`![](att:${ID})`))
  expect(store.data.attachments).toEqual({ [ID]: 'AAAA' })
  // the reference lands in the editor first; the image needs the next render with new attachments
  await waitFor(() =>
    expect(document.querySelector('img.att-image')?.getAttribute('src')).toBe(
      'data:image/webp;base64,AAAA'
    )
  )
})

test('a too large or failed screenshot shows why, and the next good one clears it', async () => {
  const { ImageTooLarge } = await import('../../src/renderer/src/screenshot')
  screenshot.toAttachment.mockRejectedValueOnce(new ImageTooLarge())
  const { store } = setup()
  pasteImage()
  expect((await screen.findByRole('alert')).textContent).toBe('Картинка завелика')
  await expectFollowsLanguage('Картинка завелика', 'The image is too large')
  screenshot.toAttachment.mockRejectedValueOnce(new Error('decode failed'))
  pasteImage()
  await waitFor(() =>
    expect(screen.getByRole('alert').textContent).toBe('Не вдалося: decode failed')
  )
  await expectFollowsLanguage('Не вдалося: decode failed', 'Failed: decode failed')
  expect(project(store, 'app')?.content).not.toContain('att:')
  screenshot.toAttachment.mockResolvedValueOnce({ id: ID, base64: 'AAAA' })
  pasteImage()
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
})

test('a vault without attachments shows a missing image in place of its reference', () => {
  const data = demoData()
  data.projects[0].content = `![](att:${ID})`
  setup(data)
  expect(screen.getByText('Картинку не знайдено')).toBeTruthy()
})

test('the project header shows export and save status as icons with their names kept', () => {
  setup(demoData(), { saveStatus: 'draft' })
  const exportButton = screen.getByRole('button', { name: 'Експорт…' })
  expect(exportButton.textContent).toBe('')
  expect(exportButton.getAttribute('title')).toBe('Експорт…')
  expect(exportButton.querySelector('svg')).not.toBeNull()
  const status = document.querySelector('.save-status') as HTMLElement
  expect(status.getAttribute('title')).toBe('Чернетка')
  expect(status.getAttribute('aria-live')).toBe('polite')
  expect(status.querySelector('svg')).not.toBeNull()
  expect(status.querySelector('.visually-hidden')?.textContent).toBe('Чернетка')
})

test('the saved status has its own icon', () => {
  setup()
  const status = document.querySelector('.save-status') as HTMLElement
  expect(status.getAttribute('title')).toBe('Збережено')
  expect(status.querySelector('svg.saved-icon')).not.toBeNull()
})

const OUTLINE = '# Сервери\nтекст\n## Staging\nhost #доступи\n\n## Production\n```\n# коментар\n```'

function outlineData(): VaultData {
  const data = demoData()
  data.projects[0] = { ...data.projects[0], content: OUTLINE }
  return data
}

const cursorLine = (): number => {
  const dom = document.querySelector('.cm-editor') as HTMLElement
  const view = EditorView.findFromDOM(dom) as EditorView
  return view.state.doc.lineAt(view.state.selection.main.head).number
}

test('Cmd+Shift+O lists the headings of the project and jumps to the one picked', () => {
  setup(outlineData())
  fireEvent.keyDown(window, { code: 'KeyO', metaKey: true })
  expect(screen.queryByRole('dialog')).toBeNull()

  fireEvent.keyDown(window, { code: 'KeyO', metaKey: true, shiftKey: true })
  const dialog = within(screen.getByRole('dialog', { name: 'Зміст' }))
  const input = dialog.getByPlaceholderText('Заголовок')
  expect(document.activeElement).toBe(input)
  expect(dialog.getAllByRole('button').map((b) => [b.textContent, b.dataset.level])).toEqual([
    ['Сервери', '1'],
    ['Staging', '2'],
    ['Production', '2']
  ])
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(cursorLine()).toBe(6)
  expect(document.querySelector('.zr-flash')?.textContent).toBe('## Production')
})

test('Ctrl+Shift+O filters the headings and a click jumps', () => {
  setup(outlineData())
  fireEvent.keyDown(window, { code: 'KeyO', ctrlKey: true, shiftKey: true })
  const dialog = within(screen.getByRole('dialog', { name: 'Зміст' }))
  fireEvent.change(dialog.getByPlaceholderText('Заголовок'), { target: { value: ' STAG ' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Staging' }))
  expect(cursorLine()).toBe(3)
})

test('the contents button shows only when the project has headings', () => {
  setup(outlineData())
  fireEvent.click(screen.getByRole('button', { name: 'Зміст' }))
  expect(screen.getByRole('dialog', { name: 'Зміст' })).toBeTruthy()
  fireEvent.keyDown(document, { key: 'Escape' })
  fireEvent.click(sidebar().getByRole('button', { name: 'Сайт' }))
  expect(screen.queryByRole('button', { name: 'Зміст' })).toBeNull()
})

test('the overview beside the note jumps to a line, and stays hidden once hidden', () => {
  const { store } = setup(outlineData())
  const toc = within(screen.getByRole('region', { name: 'Зміст' }))
  fireEvent.click(toc.getByRole('button', { name: 'Production' }))
  expect(cursorLine()).toBe(6)

  // the switch sits in the project header, next to export
  const toggle = (): HTMLElement => screen.getByRole('button', { name: 'Огляд' })
  expect(toggle().getAttribute('aria-pressed')).toBe('true')
  expect(toggle().title).toBe('Сховати огляд')
  fireEvent.click(toggle())
  expect(store.data.ui?.overviewHidden).toBe(true)
  expect(screen.queryByRole('complementary', { name: 'Огляд' })).toBeNull()
  fireEvent.click(sidebar().getByRole('button', { name: 'Сайт' }))
  expect(toggle().getAttribute('aria-pressed')).toBe('false')
  expect(toggle().title).toBe('Показати огляд')
  fireEvent.click(toggle())
  expect(store.data.ui?.overviewHidden).toBeUndefined()
  expect(screen.getByRole('complementary', { name: 'Огляд' })).toBeTruthy()
})

test('a link in the overview opens the other project', () => {
  const data = demoData()
  data.projects[0].content += '\nДив. [[Сайт]]'
  setup(data)
  const links = within(screen.getByRole('region', { name: 'Посилання' }))
  fireEvent.click(links.getByRole('button', { name: /Сайт/ }))
  expect(screen.getByRole('heading', { level: 1, name: 'Сайт' })).toBeTruthy()
})

test('the history of a project shows its versions, marks what changed since, and restores one', () => {
  const data = demoData()
  data.projects[2] = {
    ...data.projects[2],
    content: 'перший\nновий рядок\nкод #доступи\npin: 1234'
  }
  data.history = {
    site: [
      { at: '2026-12-10T09:00:00.000Z', content: 'перший\nстарий рядок\nкод #доступи\npin: 0000' },
      { at: '2026-12-12T18:30:00.000Z', content: 'перший' }
    ]
  }
  const { store } = setup(data)
  openMenu('Сайт')
  fireEvent.click(screen.getByRole('menuitem', { name: 'Історія версій' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Історія версій: Сайт' }))
  const versions = dialog.getAllByRole('button', { name: /2026/ })
  expect(versions).toHaveLength(2)
  // the newest version is shown first
  expect(versions[0].getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(versions[1])
  expect(versions[1].getAttribute('aria-pressed')).toBe('true')
  const lines = [...document.querySelectorAll('.history-line')]
  expect(lines.map((l) => [l.textContent, l.classList.contains('changed')])).toEqual([
    ['перший', false],
    ['старий рядок', true],
    ['код #доступи', false],
    ['pin: ••••••••', true]
  ])

  fireEvent.click(dialog.getByRole('button', { name: 'Відновити цю версію' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  const site = store.data.projects.find((p) => p.id === 'site')
  expect(site?.content).toBe('перший\nстарий рядок\nкод #доступи\npin: 0000')
  expect(store.data.history?.site.at(-1)?.content).toBe(
    'перший\nновий рядок\nкод #доступи\npin: 1234'
  )
  expect(screen.getByRole('heading', { level: 1, name: 'Сайт' })).toBeTruthy()
})

test('a project without history says when versions appear', () => {
  setup()
  openMenu('Сайт')
  fireEvent.click(screen.getByRole('menuitem', { name: 'Історія версій' }))
  expect(screen.getByText(/Історії ще немає/)).toBeTruthy()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('a project without headings says how to make one', () => {
  setup()
  fireEvent.click(sidebar().getByRole('button', { name: 'Сайт' }))
  fireEvent.keyDown(window, { code: 'KeyO', metaKey: true, shiftKey: true })
  expect(screen.getByText('У проєкті немає заголовків: рядків, що починаються з «# »')).toBeTruthy()
})

test('Cmd+Shift+O does nothing outside a project and never replaces an open dialog', async () => {
  setup(outlineData())
  fireEvent.click(screen.getByRole('button', { name: 'Імпорт' }))
  fireEvent.keyDown(window, { code: 'KeyO', metaKey: true, shiftKey: true })
  await waitFor(() => expect(screen.getByRole('dialog', { name: 'Імпорт' })).toBeTruthy())
  expect(screen.queryByRole('dialog', { name: 'Зміст' })).toBeNull()
  fireEvent.keyDown(document, { key: 'Escape' })

  fireEvent.click(sidebar().getByRole('button', { name: /Задачі/ }))
  fireEvent.keyDown(window, { code: 'KeyO', metaKey: true, shiftKey: true })
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('the filter narrows a tag list and starts empty for another tag', () => {
  setup()
  fireEvent.click(sidebar().getByRole('button', { name: /доступи/ }))
  const filter = screen.getByRole('searchbox', { name: 'Фільтр' })
  fireEvent.change(filter, { target: { value: 'мобільний user' } })
  expect(screen.getByText('staging #доступи')).toBeTruthy()
  fireEvent.change(filter, { target: { value: 's3cret' } })
  expect(screen.queryByText('staging #доступи')).toBeNull()
  expect(screen.getByText('Нічого не знайдено.')).toBeTruthy()

  fireEvent.click(sidebar().getByRole('button', { name: /ідея/ }))
  expect((screen.getByRole('searchbox', { name: 'Фільтр' }) as HTMLInputElement).value).toBe('')
})

test('the task filter stays between open and done tasks', () => {
  setup()
  fireEvent.click(sidebar().getByRole('button', { name: /Задачі/ }))
  fireEvent.change(screen.getByRole('searchbox', { name: 'Фільтр' }), {
    target: { value: 'дизайн' }
  })
  expect(screen.getAllByRole('checkbox').map((c) => c.closest('li')?.textContent)).toEqual([
    expect.stringContaining('темна тема')
  ])
  fireEvent.click(screen.getByRole('button', { name: 'Виконані' }))
  expect((screen.getByRole('searchbox', { name: 'Фільтр' }) as HTMLInputElement).value).toBe(
    'дизайн'
  )
  expect(screen.getByText('Нічого не знайдено.')).toBeTruthy()
})

test('search results have no filter of their own', () => {
  setup()
  fireEvent.change(screen.getByPlaceholderText('Пошук у всіх проєктах'), {
    target: { value: 'тема' }
  })
  expect(screen.queryByRole('searchbox', { name: 'Фільтр' })).toBeNull()
})

test('Cmd+Shift+F puts the cursor in the search field with its text selected', async () => {
  setup()
  const search = screen.getByPlaceholderText('Пошук у всіх проєктах') as HTMLInputElement
  fireEvent.change(search, { target: { value: 'тема' } })
  ;(document.activeElement as HTMLElement).blur()
  fireEvent.keyDown(window, { code: 'KeyF', metaKey: true })
  expect(document.activeElement).not.toBe(search)

  fireEvent.keyDown(window, { code: 'KeyF', ctrlKey: true, shiftKey: true })
  expect(document.activeElement).toBe(search)
  expect([search.selectionStart, search.selectionEnd]).toEqual([0, 4])

  fireEvent.click(screen.getByRole('button', { name: 'Імпорт' }))
  await screen.findByRole('dialog', { name: 'Імпорт' })
  search.blur()
  fireEvent.keyDown(window, { code: 'KeyF', metaKey: true, shiftKey: true })
  expect(document.activeElement).not.toBe(search)
})

test('search marks the match and never finds a hidden value', () => {
  setup()
  const search = screen.getByPlaceholderText('Пошук у всіх проєктах')
  fireEvent.change(search, { target: { value: 'ПОРТФ' } })
  expect([...document.querySelectorAll('.result-text mark')].map((m) => m.textContent)).toEqual([
    'портф'
  ])
  expect(document.querySelector('.result-text')?.textContent).toBe('оновити портфоліо')

  fireEvent.change(search, { target: { value: 's3cret' } })
  expect(screen.getByText('Нічого не знайдено.')).toBeTruthy()
})

function linkData(): VaultData {
  const data = demoData()
  data.projects[0] = {
    ...data.projects[0],
    content: 'деплой: [[Сайт]], дизайн: [[Мобільний застосунок › Дизайн]]'
  }
  return data
}

test('Cmd+click on a [[link]] opens that project', () => {
  setup(linkData())
  fireEvent.mouseDown(document.querySelector('.zr-link') as HTMLElement, { metaKey: true })
  expect(heading()).toBe('Сайт')
})

test('renaming a project rewrites the links to it and to its subprojects', () => {
  const { store } = setup(linkData())
  fireEvent.doubleClick(sidebar().getByRole('button', { name: 'Мобільний застосунок' }))
  const input = screen.getByRole('textbox', { name: 'Назва проєкту' })
  fireEvent.change(input, { target: { value: 'Застосунок' } })
  fireEvent.blur(input)
  expect(project(store, 'app')?.content).toBe('деплой: [[Сайт]], дизайн: [[Застосунок › Дизайн]]')
  expect(project(store, 'app')?.name).toBe('Застосунок')
})

function datedData(): VaultData {
  const data = demoData()
  data.projects[2] = {
    ...data.projects[2],
    content:
      'оновити портфоліо\n- [ ] зустріч @2026-12-20\n- [ ] продовжити домен @01.12.2026\n- [ ] звіт @2026-12-05\n- [ ] оплатити хостинг @2026-12-04\n- [ ] план @2027-01-10\n- [x] старе @2026-11-01'
  }
  return data
}

test('open tasks go by date with a due label, and due ones turn the task count red', () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 4, 12))
  setup(datedData())
  expect(
    sidebar()
      .getByRole('button', { name: /Задачі/ })
      .querySelector('.count.urgent')
  ).not.toBeNull()
  fireEvent.click(sidebar().getByRole('button', { name: /Задачі/ }))
  const rows = [...document.querySelectorAll('.results li')].map((li) => [
    li.querySelector('.result-text')?.textContent,
    li.querySelector('.due')?.textContent ?? null,
    li.querySelector('.due')?.className ?? null
  ])
  expect(rows).toEqual([
    ['- [ ] продовжити домен @01.12.2026', 'прострочено 3 дн.', 'due due-overdue'],
    ['- [ ] оплатити хостинг @2026-12-04', 'сьогодні', 'due due-today'],
    ['- [ ] звіт @2026-12-05', 'завтра', 'due due-later'],
    ['- [ ] зустріч @2026-12-20', '20 груд.', 'due due-later'],
    ['- [ ] план @2027-01-10', '10 січ. 2027 р.', 'due due-later'],
    ['- [ ] зібрати збірку', null, null],
    ['- [ ] темна тема', null, null]
  ])
  fireEvent.click(screen.getByRole('button', { name: 'Виконані' }))
  expect(document.querySelector('.due')).toBeNull()
  vi.useRealTimers()
})

test('a secret block with a date in its tag line shows when it expires; expiring ones turn the count red', () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 4, 12))
  const data = demoData()
  const secrets = () => sidebar().getByRole('button', { name: /доступи/ })
  setup(data)
  expect(secrets().querySelector('.count.urgent')).toBeNull()
  cleanup()

  data.projects[2] = {
    ...data.projects[2],
    content: 'сертифікат #доступи @2026-12-06\nkey: x\n\nхостинг #доступи @2027-02-01\nlogin: y'
  }
  setup(data)
  expect(secrets().querySelector('.count.urgent')).not.toBeNull()
  fireEvent.click(secrets())
  expect([...document.querySelectorAll('.results .due')].map((d) => d.textContent)).toEqual([
    '6 груд.',
    '1 лют. 2027 р.'
  ])
  vi.useRealTimers()
})

test('the secrets list checks passwords: repeated and weak ones, masked, and not reopened later', () => {
  const data = demoData()
  data.projects[2] = {
    ...data.projects[2],
    content: 'хостинг #доступи\nlogin: me\npassword: s3cret'
  }
  const { store } = setup(data)
  fireEvent.click(sidebar().getByRole('button', { name: /доступи/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Перевірити паролі' }))
  expect(heading()).toBe('Перевірка паролів')
  const rows = [...document.querySelectorAll('.results li')].map((li) => [
    li.querySelector('.result-text')?.textContent,
    li.querySelector('.due')?.textContent
  ])
  expect(rows).toEqual([
    ['password: ••••••••', 'повторюється: 2 · слабкий'],
    ['password: ••••••••', 'повторюється: 2 · слабкий']
  ])
  expect(store.data.ui?.lastView).toEqual({ kind: 'tag', tag: 'доступи' })
  fireEvent.click(screen.getAllByRole('button', { name: /password: / })[1])
  expect(heading()).toBe('Сайт')
})

test('with nothing to fix the password check says so', () => {
  const data = demoData()
  data.projects[0].content = data.projects[0].content.replace('s3cret', 'Tr1cky-Long-Phrase')
  setup(data)
  fireEvent.click(sidebar().getByRole('button', { name: /доступи/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Перевірити паролі' }))
  expect(screen.getByText('Повторюваних і слабких паролів немає.')).toBeTruthy()
})

test('without due tasks the task count stays plain', () => {
  setup()
  expect(
    sidebar()
      .getByRole('button', { name: /Задачі/ })
      .querySelector('.count.urgent')
  ).toBeNull()
})

/** Demo data where "Сайт" holds a task, a tag and a word to search for. */
function siteWithTask(template = false): VaultData {
  const data = demoData()
  const site = data.projects.find((p) => p.id === 'site') as Project
  site.content = '- [ ] купити домен @2026-01-01\nоновити портфоліо #ідея'
  if (template) site.template = true
  return data
}
const taskCount = (): string =>
  sidebar()
    .getByRole('button', { name: /Задачі/ })
    .querySelector('.count')?.textContent ?? ''
const templateNames = (): string[] =>
  [...document.querySelectorAll('.side-list.templates .side-item')].map((b) => b.textContent ?? '')

test('a project made a template is listed apart and left out of tasks, tags and search', () => {
  const { store } = setup(siteWithTask())
  expect(taskCount()).toBe('3')
  expect(screen.queryByText('Шаблони')).toBeNull()

  openMenu('Сайт')
  fireEvent.click(screen.getByRole('menuitem', { name: 'Зробити шаблоном' }))
  expect(project(store, 'site')?.template).toBe(true)
  expect(screen.getByText('Шаблони')).toBeTruthy()
  expect(templateNames()).toEqual(['Сайт'])
  expect(taskCount()).toBe('2')
  expect(
    sidebar()
      .getByRole('button', { name: /Задачі/ })
      .querySelector('.urgent')
  ).toBeNull()
  expect(sidebar().getByRole('button', { name: /ідея/ }).textContent).toBe('💡ідея1')

  fireEvent.click(sidebar().getByRole('button', { name: /Задачі/ }))
  expect(screen.queryByText('купити домен @2026-01-01')).toBeNull()
  fireEvent.change(screen.getByPlaceholderText('Пошук у всіх проєктах'), {
    target: { value: 'портфоліо' }
  })
  expect(screen.getByText('Нічого не знайдено.')).toBeTruthy()

  openMenu('Сайт')
  const items = screen.getAllByRole('menuitem').map((b) => b.textContent)
  expect(items).toEqual([
    'Перейменувати',
    'Більше не шаблон',
    'Історія версій',
    'Експорт…',
    'Видалити'
  ])
  fireEvent.click(screen.getByRole('menuitem', { name: 'Більше не шаблон' }))
  expect(project(store, 'site')?.template).toBeUndefined()
  expect(screen.queryByText('Шаблони')).toBeNull()
  expect(taskCount()).toBe('3')
})

test('a subproject or a project with subprojects cannot become a template or hold one', () => {
  setup(siteWithTask(true))
  openMenu('Мобільний застосунок')
  expect(screen.queryByRole('menuitem', { name: 'Зробити шаблоном' })).toBeNull()
  fireEvent.keyDown(document, { key: 'Escape' })
  openMenu('Дизайн')
  expect(screen.queryByRole('menuitem', { name: 'Зробити шаблоном' })).toBeNull()
  fireEvent.click(screen.getByRole('menuitem', { name: 'Перемістити в…' }))
  expect(screen.getAllByRole('menuitem').map((b) => b.textContent)).toEqual(['На верхній рівень'])
})

test('with templates "+" asks what to start from; a copy of a template is a new project', async () => {
  const { store } = setup(siteWithTask(true))
  fireEvent.click(screen.getByTitle('Новий проєкт'))
  expect(taskCount()).toBe('2')
  const picker = within(screen.getByRole('dialog', { name: 'Новий проєкт' }))
  expect(picker.getAllByRole('button').map((b) => b.textContent)).toEqual([
    'Порожній проєкт',
    'Сайт'
  ])
  fireEvent.click(picker.getByRole('button', { name: 'Сайт' }))
  const created = store.data.projects.at(-1) as Project
  expect(created).toMatchObject({ name: 'Сайт 2', content: project(store, 'site')?.content })
  expect(created.template).toBeUndefined()
  expect(heading()).toBe('Сайт 2')
  expect((screen.getByRole('textbox', { name: 'Назва проєкту' }) as HTMLInputElement).value).toBe(
    'Сайт 2'
  )
  // the template's task is not counted, its copy's is
  await waitFor(() => expect(taskCount()).toBe('3'))

  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Назва проєкту' }), { key: 'Escape' })
  fireEvent.click(screen.getByTitle('Новий проєкт'))
  fireEvent.click(screen.getByRole('button', { name: 'Порожній проєкт' }))
  expect(store.data.projects.at(-1)).toMatchObject({ name: 'Новий проєкт', content: '' })

  const count = store.data.projects.length
  fireEvent.click(screen.getByTitle('Новий проєкт'))
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(store.data.projects).toHaveLength(count)
})

const remembering = (lastView: unknown): VaultData => ({
  ...demoData(),
  ui: { lastView } as VaultData['ui']
})

test('it opens where the vault was left, unless that project is gone', () => {
  const site = setup(remembering({ kind: 'project', id: 'site' }))
  expect(heading()).toBe('Сайт')
  site.unmount()
  const tag = setup(remembering({ kind: 'tag', tag: 'ідея' }))
  expect(heading()).toBe('#ідея')
  tag.unmount()
  setup(remembering({ kind: 'project', id: 'gone' }))
  expect(heading()).toBe('Мобільний застосунок')
})

test('the vault remembers the open view, but not a search or a jump to a line', () => {
  const { store } = setup()
  expect(store.data.ui?.lastView).toEqual({ kind: 'project', id: 'app' })
  fireEvent.click(sidebar().getByRole('button', { name: /Задачі/ }))
  expect(store.data.ui?.lastView).toEqual({ kind: 'tasks', done: false })
  fireEvent.click(screen.getByRole('button', { name: /зібрати збірку/ }))
  expect(store.data.ui?.lastView).toEqual({ kind: 'project', id: 'app' })
  fireEvent.change(screen.getByPlaceholderText('Пошук у всіх проєктах'), {
    target: { value: 'сайт' }
  })
  expect(heading()).toBe('Пошук: сайт')
  expect(store.data.ui?.lastView).toEqual({ kind: 'project', id: 'app' })
})

test('each project keeps its cursor, also after the vault is opened again', async () => {
  const { store, unmount } = setup()
  const editor = () => document.querySelector('.cm-content') as HTMLElement
  const view = () => EditorView.findFromDOM(editor()) as EditorView
  act(() => view().dispatch({ selection: { anchor: 5 } }))
  // the position is written once the cursor rests, not on every move
  expect(store.data.ui?.cursors).toBeUndefined()
  await waitFor(() => expect(store.data.ui?.cursors).toEqual({ app: 5 }), { timeout: 2000 })
  act(() => view().dispatch({ selection: { anchor: 3 } }))
  fireEvent.click(sidebar().getByRole('button', { name: 'Сайт' }))
  expect(store.data.ui?.cursors).toEqual({ app: 3 })
  unmount()

  // a project deleted for good leaves no position behind
  const again = setup({
    ...store.data,
    ui: { lastView: { kind: 'project', id: 'app' }, cursors: { app: 3, gone: 7 } }
  })
  expect(view().state.selection.main.head).toBe(3)
  act(() => view().dispatch({ selection: { anchor: 1 } }))
  fireEvent.click(sidebar().getByRole('button', { name: 'Сайт' }))
  expect(again.store.data.ui?.cursors).toEqual({ app: 1 })
})

test('the tray asking for a project wins over the remembered view', () => {
  setup(remembering({ kind: 'tasks', done: true }), { openRequest: { id: 'site' } })
  expect(heading()).toBe('Сайт')
})
