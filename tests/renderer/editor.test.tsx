// @vitest-environment jsdom
import { EditorView } from '@codemirror/view'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { Editor } from '../../src/renderer/src/components/Editor'
import type { TagStyle } from '../../src/shared/types'
import { emptyVaultData } from '../../src/shared/types'
import { installApi } from './api'

const styles = (): TagStyle[] => emptyVaultData().tags

type HarnessProps = {
  initial: string
  onChange?: (content: string) => void
  styles?: TagStyle[]
  tags?: string[]
  markdown?: boolean
  line?: number
  nonce?: number
}

/** Feeds edits back as the next `content`, like Workspace does. */
function Harness(props: HarnessProps): React.JSX.Element {
  const [content, setContent] = useState(props.initial)
  return (
    <Editor
      content={content}
      line={props.line}
      nonce={props.nonce}
      styles={props.styles ?? styles()}
      tags={props.tags ?? ['доступи', 'ідея']}
      markdown={props.markdown ?? true}
      onChange={(next) => {
        setContent(next)
        props.onChange?.(next)
      }}
    />
  )
}

function editorView(): EditorView {
  const dom = document.querySelector('.cm-editor')
  const view = dom && EditorView.findFromDOM(dom as HTMLElement)
  if (!view) throw new Error('no editor')
  return view
}

const lines = (): string[] =>
  [...document.querySelectorAll('.cm-line')].map((l) => l.textContent ?? '')

/** jsdom has no layout: give the gutter element the line's estimated position before clicking. */
function gutterMouseDown(lineNo: number): void {
  const view = editorView()
  const from = view.state.doc.line(lineNo).from
  // element 0 is the hidden width spacer
  const el = document.querySelectorAll('.zr-gutter .cm-gutterElement')[lineNo] as HTMLElement
  el.getBoundingClientRect = () => {
    const block = view.lineBlockAt(from)
    return new DOMRect(0, view.documentTop + block.top, 10, block.height)
  }
  fireEvent.mouseDown(el, { clientX: 20, clientY: 30 })
}

test('typing into the editor reports the new content', () => {
  installApi()
  const onChange = vi.fn()
  render(<Harness initial="перший рядок" onChange={onChange} />)
  const view = editorView()
  act(() => view.dispatch({ changes: { from: view.state.doc.length, insert: '\nдругий' } }))
  expect(onChange).toHaveBeenLastCalledWith('перший рядок\nдругий')
  expect(lines()).toEqual(['перший рядок', 'другий'])
})

test('a new content prop replaces the document without reporting a change', () => {
  installApi()
  const onChange = vi.fn()
  const props = { styles: styles(), tags: [], markdown: true, onChange }
  const { rerender } = render(<Editor content="старий текст" {...props} />)
  rerender(<Editor content="новий текст" {...props} />)
  expect(lines()).toEqual(['новий текст'])
  expect(editorView().state.doc.toString()).toBe('новий текст')
})

test('the gutter shows task, tag and block markers with tag icons and colors', () => {
  installApi()
  render(
    <Harness initial={'- [ ] відкрита\n- [x] закрита\nідея #ідея\nпродовження\n\nпросто текст'} />
  )
  expect(document.querySelector('.zr-mark-open')?.textContent).toBe('☐')
  expect(document.querySelector('.zr-mark-done')?.textContent).toBe('☑')
  const tagMarks = [...document.querySelectorAll('.zr-gutter .zr-mark-tag')]
  expect(tagMarks.map((m) => m.textContent)).toContain('💡')
  expect(
    (document.querySelector('.zr-mark-bar') as HTMLElement).style.getPropertyValue('--tag-color')
  ).toBe('#2563eb')
  expect(document.querySelectorAll('.zr-done')).toHaveLength(1)
  expect(document.querySelector('.zr-done')?.textContent).toBe('- [x] закрита')
})

test('an unknown tag gets the default icon and the muted color', () => {
  installApi()
  render(<Harness initial="зустріч #робота" />)
  const mark = document.querySelectorAll('.zr-gutter .cm-gutterElement')[1].firstElementChild
  expect(mark?.textContent).toBe('#')
  expect(document.querySelector('.zr-chip')?.getAttribute('style')).toContain('var(--muted)')
})

test('clicking the gutter of a task line toggles it both ways', () => {
  installApi()
  const onChange = vi.fn()
  render(<Harness initial={'вступ\n- [ ] купити хліб'} onChange={onChange} />)
  gutterMouseDown(2)
  expect(onChange).toHaveBeenLastCalledWith('вступ\n- [x] купити хліб')
  expect(document.querySelector('.zr-done')?.textContent).toBe('- [x] купити хліб')
  gutterMouseDown(2)
  expect(onChange).toHaveBeenLastCalledWith('вступ\n- [ ] купити хліб')
  expect(screen.queryByRole('menu')).toBeNull()
})

test('the gutter menu turns a line into a task', () => {
  installApi()
  const onChange = vi.fn()
  render(<Harness initial={'перший\n  другий'} onChange={onChange} />)
  gutterMouseDown(2)
  fireEvent.click(screen.getByRole('menuitem', { name: '☐Задача' }))
  expect(onChange).toHaveBeenLastCalledWith('перший\n  - [ ] другий')
  expect(screen.queryByRole('menu')).toBeNull()
})

test('the gutter menu adds and removes a tag on the line', () => {
  installApi()
  const onChange = vi.fn()
  render(<Harness initial={'план #ідея\nрядок'} onChange={onChange} />)
  gutterMouseDown(1)
  const idea = screen.getByRole('menuitemcheckbox', { name: /ідея/ })
  expect(idea.getAttribute('aria-checked')).toBe('true')
  expect(idea.textContent).toContain('прибрати')
  expect(
    screen.getByRole('menuitemcheckbox', { name: /доступи/ }).getAttribute('aria-checked')
  ).toBe('false')
  fireEvent.click(idea)
  expect(onChange).toHaveBeenLastCalledWith('план\nрядок')

  gutterMouseDown(2)
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /доступи/ }))
  expect(onChange).toHaveBeenLastCalledWith('план\nрядок #доступи')
})

test('a new tag from the gutter menu must be a valid name', () => {
  installApi()
  const onChange = vi.fn()
  render(<Harness initial="нотатка" onChange={onChange} />)
  gutterMouseDown(1)
  fireEvent.click(screen.getByRole('menuitem', { name: '+Новий тег…' }))
  const input = screen.getByPlaceholderText('назва тегу')
  expect(document.activeElement).toBe(input)

  fireEvent.change(input, { target: { value: '1погано' } })
  expect(screen.getByText('Літери, цифри, «_» або «-», починається з літери')).toBeTruthy()
  fireEvent.submit(input)
  expect(onChange).not.toHaveBeenCalled()

  fireEvent.change(input, { target: { value: ' Робота ' } })
  expect(screen.queryByText('Літери, цифри, «_» або «-», починається з літери')).toBeNull()
  fireEvent.submit(input)
  expect(onChange).toHaveBeenLastCalledWith('нотатка #робота')
})

test('the gutter menu closes on Escape and on a click outside', async () => {
  installApi()
  render(<Harness initial="нотатка" />)
  gutterMouseDown(1)
  fireEvent.keyDown(document, { key: 'a' })
  expect(screen.getByRole('menu')).toBeTruthy()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('menu')).toBeNull()

  gutterMouseDown(1)
  const menu = screen.getByRole('menu')
  // the outside listener is attached on the next tick
  await act(() => new Promise((resolve) => setTimeout(resolve)))
  fireEvent.mouseDown(menu)
  expect(screen.queryByRole('menu')).toBeTruthy()
  fireEvent.mouseDown(document.body)
  expect(screen.queryByRole('menu')).toBeNull()
})

test('#доступи values are masked unless the cursor is on their line', () => {
  installApi()
  render(<Harness initial={'staging #доступи\nuser: demo\npassword: s3cret\nбез значення:'} />)
  const content = (): string => document.querySelector('.cm-content')?.textContent ?? ''
  expect(document.querySelectorAll('.zr-secret')).toHaveLength(2)
  expect(content()).not.toContain('demo')
  expect(content()).not.toContain('s3cret')
  expect(document.querySelectorAll('.zr-copy')).toHaveLength(2)

  const view = editorView()
  act(() => view.dispatch({ selection: { anchor: view.state.doc.line(2).from } }))
  expect(content()).toContain('demo')
  expect(content()).not.toContain('s3cret')
  expect(document.querySelectorAll('.zr-secret')).toHaveLength(1)
})

test('editing a #доступи block re-masks the new value', () => {
  installApi()
  render(<Harness initial={'#доступи\ntoken: abc'} />)
  const view = editorView()
  act(() =>
    view.dispatch({
      changes: { from: view.state.doc.length, insert: '\nkey: xyz' },
      selection: { anchor: 0 }
    })
  )
  expect(document.querySelectorAll('.zr-secret')).toHaveLength(2)
  expect(document.querySelector('.cm-content')?.textContent).not.toContain('xyz')
})

test('the copy button copies the secret and shows the result', async () => {
  const { api } = installApi()
  render(<Harness initial={'#доступи\nuser: demo\npassword: s3cret'} />)
  const buttons = screen.getAllByRole('button', { name: 'Скопіювати значення' })
  fireEvent.mouseDown(buttons[1])
  expect(api.copySecret).toHaveBeenCalledWith('s3cret')
  await waitFor(() => expect(buttons[1].textContent).toBe('✓'))
  await waitFor(() => expect(buttons[1].textContent).toBe('⧉'), { timeout: 2000 })

  api.copySecret.mockRejectedValueOnce(new Error('clipboard'))
  fireEvent.mouseDown(buttons[0])
  expect(api.copySecret).toHaveBeenLastCalledWith('demo')
  await waitFor(() => expect(buttons[0].textContent).toBe('!'))
})

test('hovering a line and leaving the editor updates the masking', () => {
  installApi()
  render(<Harness initial={'#доступи\nuser: demo'} />)
  const content = document.querySelector('.cm-content') as HTMLElement
  fireEvent.mouseMove(content, { clientX: 1, clientY: 1 })
  fireEvent.mouseMove(content, { clientX: 1, clientY: 1 })
  fireEvent.mouseLeave(content)
  fireEvent.mouseLeave(content)
  expect(document.querySelectorAll('.zr-secret')).toHaveLength(1)
})

test('the gutter menu stays usable when its line is deleted', () => {
  installApi()
  render(<Harness initial={'перший\nдругий #ідея'} />)
  gutterMouseDown(2)
  expect(screen.getByText('прибрати')).toBeTruthy()
  const view = editorView()
  act(() =>
    view.dispatch({ changes: { from: view.state.doc.line(1).to, to: view.state.doc.length } })
  )
  expect(screen.getByRole('menu')).toBeTruthy()
  expect(screen.queryByText('прибрати')).toBeNull()
})

test('a tag without a style has no color in the gutter menu', () => {
  installApi()
  render(<Harness initial="нотатка" tags={['робота']} />)
  gutterMouseDown(1)
  const icon = screen.getByRole('menuitemcheckbox', { name: /робота/ }).querySelector('.tag-icon')
  expect(icon?.getAttribute('style')).toBeNull()
})

test('mouse events on the copy button are left to the button', () => {
  installApi()
  render(<Harness initial={'#доступи\nuser: demo'} />)
  const posAtCoords = vi.spyOn(EditorView.prototype, 'posAtCoords')
  fireEvent.mouseMove(screen.getByRole('button', { name: 'Скопіювати значення' }))
  expect(posAtCoords).not.toHaveBeenCalled()
  posAtCoords.mockRestore()
})

test('hovering outside any line masks the hovered value again', () => {
  installApi()
  render(<Harness initial={'#доступи\nuser: demo'} />)
  const view = editorView()
  const posAtCoords = vi.spyOn(EditorView.prototype, 'posAtCoords')
  const content = document.querySelector('.cm-content') as HTMLElement
  posAtCoords.mockReturnValue(view.state.doc.line(2).from)
  fireEvent.mouseMove(content)
  expect(document.querySelectorAll('.zr-secret')).toHaveLength(0)
  posAtCoords.mockReturnValue(null)
  fireEvent.mouseMove(content)
  expect(document.querySelectorAll('.zr-secret')).toHaveLength(1)
  posAtCoords.mockRestore()
})

test('the editor can start with markdown highlighting off', () => {
  installApi()
  render(<Harness initial="## Заголовок" markdown={false} />)
  expect(document.querySelector('.cm-line')?.firstElementChild).toBeNull()
})

test('markdown highlighting can be turned off and on', () => {
  installApi()
  const heading = (): Element | null | undefined =>
    document.querySelector('.cm-line')?.firstElementChild
  const { rerender } = render(<Harness initial="## Заголовок" />)
  expect(heading()).toBeTruthy()
  rerender(<Harness initial="## Заголовок" markdown={false} />)
  expect(heading()).toBeNull()
  rerender(<Harness initial="## Заголовок" markdown />)
  expect(heading()).toBeTruthy()
})

test('changed tag styles recolor chips and gutter icons', () => {
  installApi()
  const { rerender } = render(<Harness initial="план #ідея" />)
  const chip = (): string => document.querySelector('.zr-chip')?.getAttribute('style') ?? ''
  const icon = (): string | null | undefined =>
    document.querySelectorAll('.zr-gutter .cm-gutterElement')[1].firstElementChild?.textContent
  expect(chip()).toContain('#2563eb')
  expect(icon()).toBe('💡')

  const recolored = styles().map((s) =>
    s.name === 'ідея' ? { ...s, icon: '★', color: '#16a34a' } : s
  )
  rerender(<Harness initial="план #ідея" styles={recolored} />)
  expect(chip()).toContain('#16a34a')
  expect(icon()).toBe('★')
})

test('a jump request selects and flashes the line, then the flash fades', () => {
  installApi()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const text = 'один\nдва\nтри'
  const { rerender } = render(<Harness initial={text} line={2} nonce={1} />)
  const view = editorView()
  expect(view.state.selection.main.head).toBe(view.state.doc.line(3).from)
  expect(document.querySelector('.zr-flash')?.textContent).toBe('три')

  act(() => view.dispatch({ changes: { from: 0, insert: '0' } }))
  expect(document.querySelector('.zr-flash')?.textContent).toBe('три')
  act(() => vi.advanceTimersByTime(1500))
  expect(document.querySelector('.zr-flash')).toBeNull()

  rerender(<Harness initial={text} line={0} nonce={2} />)
  expect(document.querySelector('.zr-flash')?.textContent).toBe('0один')
  expect(view.state.selection.main.head).toBe(0)
})

test('a jump to a line past the end or without a nonce is ignored', () => {
  installApi()
  const { rerender } = render(<Harness initial={'один\nдва'} line={5} nonce={1} />)
  expect(document.querySelector('.zr-flash')).toBeNull()
  rerender(<Harness initial={'один\nдва'} line={1} />)
  expect(document.querySelector('.zr-flash')).toBeNull()
  expect(editorView().state.selection.main.head).toBe(0)
})
