// @vitest-environment jsdom
import { acceptCompletion } from '@codemirror/autocomplete'
import { EditorView } from '@codemirror/view'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { Editor } from '../../src/renderer/src/components/Editor'
import i18n from '../../src/renderer/src/i18n'
import type { Attachments, TagStyle } from '../../src/shared/types'
import { emptyVaultData, MAX_TAG_CHARS } from '../../src/shared/types'
import { installApi } from './api'
import { editorView, gutterMouseDown } from './editorDom'

const styles = (): TagStyle[] => emptyVaultData().tags

type HarnessProps = {
  initial: string
  onChange?: (content: string) => void
  styles?: TagStyle[]
  tags?: string[]
  markdown?: boolean
  line?: number
  nonce?: number
  attachments?: Attachments
  onImage?: (file: File) => Promise<string | null>
  links?: string[]
  onOpenLink?: (name: string) => void
  cursor?: number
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
      attachments={props.attachments ?? {}}
      onImage={props.onImage ?? (async () => null)}
      links={props.links ?? ['Сайт', 'Сервери']}
      linkExists={(name) =>
        (props.links ?? ['Сайт', 'Сервери']).some((l) => l.toLowerCase() === name.toLowerCase())
      }
      onOpenLink={props.onOpenLink ?? (() => {})}
      cursor={props.cursor}
      onCursor={() => {}}
      onChange={(next) => {
        setContent(next)
        props.onChange?.(next)
      }}
    />
  )
}

const lines = (): string[] =>
  [...document.querySelectorAll('.cm-line')].map((l) => l.textContent ?? '')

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
  const props = {
    styles: styles(),
    tags: [],
    markdown: true,
    onChange,
    links: [],
    linkExists: () => false,
    onOpenLink: () => {},
    onCursor: () => {}
  }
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
  const input = screen.getByPlaceholderText('назва тегу') as HTMLInputElement
  expect(document.activeElement).toBe(input)
  // a longer name would not be read back as a tag
  expect(input.maxLength).toBe(MAX_TAG_CHARS)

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

test('a cursor left on a hidden value comes back above it, so opening shows no secret', () => {
  installApi()
  const text = 'вступ\nstaging #доступи\nuser: demo\npassword: s3cret\n\nкінець'
  const { unmount } = render(<Harness initial={text} cursor={text.indexOf('s3cret')} />)
  const view = editorView()
  expect(view.state.doc.lineAt(view.state.selection.main.head).number).toBe(2)
  expect(document.querySelectorAll('.zr-secret')).toHaveLength(2)
  unmount()

  render(<Harness initial={text} cursor={text.indexOf('інець')} />)
  expect(editorView().state.selection.main.head).toBe(text.indexOf('інець'))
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

test('the QR button shows the value as a code that Escape, a click or a minute closes', () => {
  installApi()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  render(<Harness initial={'#доступи\nuser: demo\npassword: s3cret'} />)
  const qr = (): Element | null => document.querySelector('.qr-overlay svg path')
  const buttons = screen.getAllByRole('button', { name: 'Показати QR-код' })
  expect(buttons).toHaveLength(2)

  fireEvent.mouseDown(buttons[1])
  expect(qr()?.getAttribute('d')).toMatch(/^M\d/)
  fireEvent.keyDown(document, { key: 'a' })
  expect(qr()).not.toBeNull()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(qr()).toBeNull()

  fireEvent.mouseDown(buttons[0])
  fireEvent.click(screen.getByRole('button', { name: 'Закрити QR-код' }))
  expect(qr()).toBeNull()

  fireEvent.mouseDown(buttons[0])
  act(() => vi.advanceTimersByTime(59_000))
  expect(qr()).not.toBeNull()
  act(() => vi.advanceTimersByTime(1000))
  expect(qr()).toBeNull()
  vi.useRealTimers()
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

const ID = '0123456789abcdef'
const OTHER = 'fedcba9876543210'
const png = (): File => new File([new Uint8Array(4)], 'shot.png', { type: 'image/png' })
const images = (): HTMLImageElement[] => [
  ...document.querySelectorAll<HTMLImageElement>('img.att-image')
]

function paste(data: { files?: File[]; text?: string }): void {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  const files = data.files ?? []
  Object.defineProperty(event, 'clipboardData', {
    value: {
      types: [
        ...(data.text === undefined ? [] : ['text/plain']),
        ...(files.length ? ['Files'] : [])
      ],
      files,
      getData: (type: string) => (type === 'text/plain' ? (data.text ?? '') : '')
    }
  })
  act(() => {
    document.querySelector('.cm-content')?.dispatchEvent(event)
  })
}

test('a pasted image goes in on its own line', async () => {
  installApi()
  const onChange = vi.fn()
  const onImage = vi.fn(async () => ID)
  render(<Harness initial="текст" onChange={onChange} onImage={onImage} />)
  const view = editorView()
  act(() => view.dispatch({ selection: { anchor: 2 } }))
  paste({ files: [png()] })
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(`те\n![](att:${ID})\nкст`))
  expect(onImage).toHaveBeenCalledWith(expect.any(File))
})

test('on an empty line a pasted image takes that line', async () => {
  installApi()
  const onChange = vi.fn()
  render(<Harness initial={'a\n\nb'} onChange={onChange} onImage={async () => ID} />)
  const view = editorView()
  act(() => view.dispatch({ selection: { anchor: 2 } }))
  paste({ files: [png()] })
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(`a\n![](att:${ID})\nb`))
})

test('pasting text with an image alongside inserts the text', () => {
  installApi()
  const onImage = vi.fn(async () => ID)
  const onChange = vi.fn()
  render(<Harness initial="" onChange={onChange} onImage={onImage} />)
  paste({ files: [png()], text: 'з Word' })
  expect(onChange).toHaveBeenLastCalledWith('з Word')
  expect(onImage).not.toHaveBeenCalled()
})

test('a paste without an image file is left to the editor', () => {
  installApi()
  const onImage = vi.fn(async () => ID)
  render(<Harness initial="" onImage={onImage} />)
  paste({ files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] })
  expect(onImage).not.toHaveBeenCalled()
})

test('onImage returning null inserts nothing', async () => {
  installApi()
  const onChange = vi.fn()
  const onImage = vi.fn(async () => null)
  render(<Harness initial="текст" onChange={onChange} onImage={onImage} />)
  paste({ files: [png()] })
  await waitFor(() => expect(onImage).toHaveBeenCalled())
  await act(async () => {})
  expect(onChange).not.toHaveBeenCalled()
})

test('a reference shows the image under its line', () => {
  installApi()
  const { rerender } = render(<Harness initial={`опис\n![](att:${ID})`} />)
  expect(screen.getByText('Картинку не знайдено')).toBeTruthy()
  rerender(<Harness initial="" attachments={{ [ID]: 'AAAA' }} />)
  expect(images().map((i) => i.getAttribute('src'))).toEqual(['data:image/webp;base64,AAAA'])
  expect(screen.queryByText('Картинку не знайдено')).toBeNull()
})

test('an image in a #доступи block is blurred until its line has the cursor', () => {
  installApi()
  render(
    <Harness
      initial={`#доступи\n![](att:${ID})\n\nпоза блоком ![](att:${OTHER})`}
      attachments={{ [ID]: 'AAAA', [OTHER]: 'BBBB' }}
    />
  )
  expect(images().map((i) => i.classList.contains('blurred'))).toEqual([true, false])
  const view = editorView()
  act(() => view.dispatch({ selection: { anchor: view.state.doc.line(2).from } }))
  expect(images().map((i) => i.classList.contains('blurred'))).toEqual([false, false])
})

test('an image in a #secrets block is blurred like in #доступи', () => {
  installApi()
  render(<Harness initial={`#secrets\n![](att:${ID})`} attachments={{ [ID]: 'AAAA' }} />)
  expect(images().map((i) => i.classList.contains('blurred'))).toEqual([true])
})

test('clicking an image opens it full size; Escape or a click closes it', () => {
  installApi()
  render(<Harness initial={`![](att:${ID})`} attachments={{ [ID]: 'AAAA' }} />)
  fireEvent.click(images()[0])
  const full = (): Element | null => document.querySelector('.image-overlay img')
  expect(full()?.getAttribute('src')).toBe('data:image/webp;base64,AAAA')
  fireEvent.keyDown(document, { key: 'a' })
  expect(full()).not.toBeNull()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(full()).toBeNull()
  fireEvent.click(images()[0])
  fireEvent.click(screen.getByRole('button', { name: 'Закрити картинку' }))
  expect(full()).toBeNull()
})

test('undo after deleting the reference line shows the image again', () => {
  installApi()
  render(<Harness initial={`a\n![](att:${ID})`} attachments={{ [ID]: 'AAAA' }} />)
  const view = editorView()
  act(() => view.dispatch({ changes: { from: 1, to: view.state.doc.length } }))
  expect(images()).toHaveLength(0)
  // jsdom reports no platform, so the undo key is Ctrl+Z
  fireEvent.keyDown(view.contentDOM, { key: 'z', ctrlKey: true })
  expect(images()).toHaveLength(1)
})

test('an image pasted at either end of a #доступи line stays inside the block', async () => {
  installApi()
  const initial = 'srv #доступи\npass: x\nuser: y'
  const expected = `srv #доступи\npass: x\n![](att:${ID})\nuser: y`
  for (const at of [
    (v: EditorView) => v.state.doc.line(2).to,
    (v: EditorView) => v.state.doc.line(3).from
  ]) {
    const onChange = vi.fn()
    const { unmount } = render(
      <Harness initial={initial} onChange={onChange} onImage={async () => ID} />
    )
    const view = editorView()
    act(() => view.dispatch({ selection: { anchor: at(view) } }))
    paste({ files: [png()] })
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(expected))
    unmount()
  }
})

test('a loaded image makes the editor measure its height again', () => {
  installApi()
  render(<Harness initial={`![](att:${ID})`} attachments={{ [ID]: 'AAAA' }} />)
  const measure = vi.spyOn(EditorView.prototype, 'requestMeasure')
  fireEvent.load(images()[0])
  expect(measure).toHaveBeenCalled()
  measure.mockRestore()
})

test('an image cannot be dragged out of the editor', () => {
  installApi()
  render(<Harness initial={`![](att:${ID})`} attachments={{ [ID]: 'AAAA' }} />)
  expect(images()[0].getAttribute('draggable')).toBe('false')
})

test('a language switch relabels the editor without losing the text or undo', async () => {
  installApi()
  render(
    <Harness initial={`- [ ] task\nhost #доступи\npass: x\n![](att:${ID})\n2fa: ${TOTP_SEED}`} />
  )
  const view = editorView()
  act(() => view.dispatch({ changes: { from: view.state.doc.length, insert: '\ntyped' } }))
  fireEvent.keyDown(view.contentDOM, { key: 'f', ctrlKey: true })
  expect(screen.getByPlaceholderText('Знайти')).toBeTruthy()

  await act(async () => {
    await i18n.changeLanguage('en')
  })
  expect(screen.getAllByRole('button', { name: 'Copy value' }).length).toBeGreaterThan(0)
  expect(screen.getByRole('button', { name: 'Copy code' })).toBeTruthy()
  expect(screen.getByText('Image not found')).toBeTruthy()
  expect(screen.getByPlaceholderText('Find')).toBeTruthy()
  expect(document.querySelector('.zr-mark-open')?.getAttribute('title')).toBe(
    'Mark done / not done'
  )
  expect(editorView()).toBe(view)
  expect(view.state.doc.toString().endsWith('\ntyped')).toBe(true)

  fireEvent.keyDown(view.contentDOM, { key: 'z', ctrlKey: true })
  expect(view.state.doc.toString()).toBe(
    `- [ ] task\nhost #доступи\npass: x\n![](att:${ID})\n2fa: ${TOTP_SEED}`
  )
})

test('screen reader announcements of the editor follow the interface language', async () => {
  installApi()
  render(<Harness initial="x" />)
  const phrases = (): string[] =>
    [
      'Control character',
      'Selection deleted',
      'replaced match on line $',
      'replaced $ matches'
    ].map((p) => editorView().state.phrase(p, 3))
  expect(phrases()).toEqual([
    'Керівний символ',
    'Виділене видалено',
    'замінено збіг у рядку 3',
    'замінено збігів: 3'
  ])
  await act(async () => {
    await i18n.changeLanguage('en')
  })
  expect(phrases()).toEqual([
    'Control character',
    'Selection deleted',
    'replaced match on line 3',
    'replaced 3 matches'
  ])
})

const cursorLine = (): number => {
  const v = editorView()
  return v.state.doc.lineAt(v.state.selection.main.head).number
}

test('Ctrl+Alt+] and Ctrl+Alt+[ jump between tagged lines', () => {
  installApi()
  render(<Harness initial={'вступ\nhost #доступи\nuser: x\n\nідея #ідея\nкінець'} />)
  const key = (char: ']' | '['): void => {
    fireEvent.keyDown(editorView().contentDOM, {
      key: char,
      keyCode: char === ']' ? 221 : 219,
      ctrlKey: true,
      altKey: true
    })
  }
  key(']')
  expect(cursorLine()).toBe(2)
  key(']')
  expect(cursorLine()).toBe(5)
  key(']')
  expect(cursorLine()).toBe(2)
  key('[')
  expect(cursorLine()).toBe(5)
})

test('the gutter menu of a tagged line jumps to the next block with that tag', () => {
  installApi()
  render(<Harness initial={'host #доступи\nuser: x\n\nідея #ідея\n\ndb #доступи'} />)
  gutterMouseDown(1)
  fireEvent.click(screen.getByRole('menuitem', { name: '↓Наступний #доступи' }))
  expect(cursorLine()).toBe(6)
  expect(screen.queryByRole('menu')).toBeNull()
  gutterMouseDown(4)
  expect(screen.queryByRole('menuitem', { name: '↓Наступний #ідея' })).toBeNull()
})

test('without tagged lines the tag jump keeps the cursor where it is', () => {
  installApi()
  const onChange = vi.fn()
  render(<Harness initial={'перший\nдругий'} onChange={onChange} />)
  fireEvent.keyDown(editorView().contentDOM, {
    key: ']',
    keyCode: 221,
    ctrlKey: true,
    altKey: true
  })
  expect(cursorLine()).toBe(1)
  expect(onChange).not.toHaveBeenCalled()
})

const PASSWORD = /^[A-Za-z0-9!#%+\-=?@^_]{20}$/

test('Ctrl+Alt+P puts a new password in place of the selection', () => {
  installApi()
  render(<Harness initial={'password: old'} />)
  const v = editorView()
  act(() => v.dispatch({ selection: { anchor: 10, head: 13 } }))
  fireEvent.keyDown(v.contentDOM, { key: 'p', keyCode: 80, ctrlKey: true, altKey: true })
  const [, value] = lines()[0].split('password: ')
  expect(value).toMatch(PASSWORD)
  expect(v.state.selection.main.head).toBe(30)
})

test('the gutter menu adds a password at the end of its line', () => {
  installApi()
  render(<Harness initial={'password:\n\nkey: '} />)
  for (const line of [1, 2, 3]) {
    gutterMouseDown(line)
    fireEvent.click(screen.getByRole('menuitem', { name: '🔑Вставити пароль' }))
    expect(screen.queryByRole('menu')).toBeNull()
  }
  const [first, second, third] = editorView().state.doc.toString().split('\n')
  expect(first.slice('password: '.length)).toMatch(PASSWORD)
  expect(second).toMatch(PASSWORD)
  expect(third.slice('key: '.length)).toMatch(PASSWORD)
})

test('a link to a project is styled; a missing one is struck out and does not open', () => {
  installApi()
  const onOpenLink = vi.fn()
  render(<Harness initial={'див. [[сайт]] і [[Нема]]'} onOpenLink={onOpenLink} />)
  const link = document.querySelector('.zr-link') as HTMLElement
  expect(link.textContent).toBe('[[сайт]]')
  expect(link.title).toBe('Ctrl+клік — відкрити')
  const missing = document.querySelector('.zr-link-missing') as HTMLElement
  expect(missing.textContent).toBe('[[Нема]]')
  expect(missing.title).toBe('Немає такого проєкту')

  fireEvent.mouseDown(link)
  expect(onOpenLink).not.toHaveBeenCalled()
  fireEvent.mouseDown(missing, { ctrlKey: true })
  expect(onOpenLink).not.toHaveBeenCalled()
  fireEvent.mouseDown(link, { metaKey: true })
  fireEvent.mouseDown(link, { ctrlKey: true })
  expect(onOpenLink.mock.calls).toEqual([['сайт'], ['сайт']])
})

test('on a Mac the link hint says Cmd; blank brackets are not a link', () => {
  installApi()
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
  render(<Harness initial={'[[Сайт]] [[ ]]'} />)
  expect((document.querySelector('.zr-link') as HTMLElement).title).toBe('Cmd+клік — відкрити')
  expect(document.querySelectorAll('.zr-link, .zr-link-missing')).toHaveLength(1)
  vi.restoreAllMocks()
})

test('a link turns live once its project exists', () => {
  installApi()
  const { rerender } = render(<Harness initial={'[[Нема]]'} />)
  expect(document.querySelector('.zr-link-missing')).not.toBeNull()
  rerender(<Harness initial={'[[Нема]]'} links={['Сайт', 'Нема']} />)
  expect(document.querySelector('.zr-link-missing')).toBeNull()
  expect(document.querySelector('.zr-link')?.textContent).toBe('[[Нема]]')
})

test('typing [[ offers the project names, and picking one closes the link', async () => {
  installApi()
  render(<Harness initial={''} links={['Сайт', 'Сервери', 'Сайт › Доступи']} />)
  const v = editorView()
  v.focus()
  act(() =>
    v.dispatch({
      changes: { from: 0, insert: '[[Са' },
      selection: { anchor: 4 },
      userEvent: 'input.type'
    })
  )
  await waitFor(() =>
    expect([...document.querySelectorAll('.cm-completionLabel')].map((l) => l.textContent)).toEqual(
      ['Сайт', 'Сайт › Доступи']
    )
  )
  // completion ignores an accept in its first 75 ms, so a stray Enter does not pick
  await new Promise((r) => setTimeout(r, 100))
  act(() => {
    acceptCompletion(v)
  })
  expect(v.state.doc.toString()).toBe('[[Сайт]]')
})

test('completing inside an existing link does not double its closing brackets', async () => {
  installApi()
  render(<Harness initial={'[[Се]]'} />)
  const v = editorView()
  v.focus()
  act(() =>
    v.dispatch({
      changes: { from: 4, insert: 'р' },
      selection: { anchor: 5 },
      userEvent: 'input.type'
    })
  )
  await waitFor(() =>
    expect(document.querySelector('.cm-completionLabel')?.textContent).toBe('Сервери')
  )
  await new Promise((r) => setTimeout(r, 100))
  act(() => {
    acceptCompletion(v)
  })
  expect(v.state.doc.toString()).toBe('[[Сервери]]')
})

test('outside [[ no project names are offered', async () => {
  installApi()
  render(<Harness initial={''} />)
  const v = editorView()
  v.focus()
  act(() =>
    v.dispatch({
      changes: { from: 0, insert: 'Са' },
      selection: { anchor: 2 },
      userEvent: 'input.type'
    })
  )
  await new Promise((r) => setTimeout(r, 300))
  expect(document.querySelector('.cm-tooltip-autocomplete')).toBeNull()
})

test('a date in an open task is marked, in red once it is past', () => {
  installApi()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 4, 12))
  render(
    <Harness
      initial={
        '- [ ] a @01.12.2026\n- [ ] b @2026-12-04\n- [x] c @01.12.2026\nтекст @01.12.2026\n\nтокен #доступи @01.12.2026\nk: v\n\nключ #доступи @2026-12-10\nk: v\n\nпізніше #доступи @2027-01-10\n\n- [ ] d @2026-12-30'
      }
    />
  )
  expect(
    [...document.querySelectorAll('.zr-date')].map((d) => [d.textContent, d.className])
  ).toEqual([
    ['@01.12.2026', 'zr-date zr-date-overdue'],
    ['@2026-12-04', 'zr-date zr-date-today'],
    ['@01.12.2026', 'zr-date'],
    ['@01.12.2026', 'zr-date zr-date-overdue'],
    ['@2026-12-10', 'zr-date zr-date-soon'],
    ['@2027-01-10', 'zr-date'],
    ['@2026-12-30', 'zr-date']
  ])
  vi.useRealTimers()
})

test('headings and the lines of a secret block are marked for their own look', () => {
  installApi()
  render(
    <Harness
      initial={
        '## Реліз\nтекст\n```\n# не заголовок\n```\n\nstaging #доступи\nlogin: a\npassword: b\n\nкінець'
      }
    />
  )
  const lines = [...document.querySelectorAll('.cm-line')]
  expect(lines.map((l) => l.className.replace('cm-line', '').trim())).toEqual([
    'zr-heading',
    '',
    '',
    '',
    '',
    '',
    'zr-secret-line zr-secret-first',
    'zr-secret-line',
    'zr-secret-line zr-secret-last',
    '',
    ''
  ])
})

// RFC 6238 test seed; at 59 s its 6-digit code is 287082 and is valid 1 s more
const TOTP_SEED = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
const totpText = (): string => document.querySelector('.zr-totp')?.textContent ?? ''

test('a 2fa key shows its current code, hidden until the line is opened', async () => {
  const { api } = installApi()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(59_000)
  const text = `#доступи\nlogin: demo\n2fa: ${TOTP_SEED}`
  const { rerender } = render(<Harness initial={text} />)
  expect(document.querySelectorAll('.zr-totp')).toHaveLength(1)
  await waitFor(() => expect(totpText()).toBe('••• •••1 с⧉'))
  // clicking the code itself does not move the cursor there, so it stays hidden
  fireEvent.mouseDown(document.querySelector('.zr-totp-code') as Element)
  expect(totpText()).toBe('••• •••1 с⧉')

  fireEvent.mouseDown(screen.getByRole('button', { name: 'Скопіювати код' }))
  await waitFor(() => expect(api.copySecret).toHaveBeenCalledWith('287082'))

  rerender(<Harness initial={text} line={2} nonce={1} />)
  await waitFor(() => expect(totpText()).toBe('287 0821 с⧉'))

  // the widget refreshes itself every second: a new 30 s window and a new code
  vi.setSystemTime(60_000)
  await waitFor(
    () => {
      expect(totpText()).toMatch(/^\d{3} \d{3}30 с⧉$/)
      expect(totpText()).not.toContain('287 082')
    },
    { timeout: 2000 }
  )
  vi.useRealTimers()
})

test('an otpauth link under any key shows a code; other values do not', () => {
  installApi()
  render(
    <Harness
      initial={`#доступи\ngithub: otpauth://totp/x?secret=${TOTP_SEED}&digits=8\npassword: ${TOTP_SEED}`}
    />
  )
  expect(document.querySelectorAll('.zr-totp')).toHaveLength(1)
})

const findField = (): HTMLInputElement => screen.getByPlaceholderText('Знайти') as HTMLInputElement
const replaceField = (): HTMLInputElement =>
  screen.getByPlaceholderText('Замінити на') as HTMLInputElement
const selected = (): string => {
  const { from, to } = editorView().state.selection.main
  return `${from}-${to}`
}

test('Ctrl+F opens only the search; Enter and Shift+Enter go through the matches', () => {
  installApi()
  render(<Harness initial={'alpha Beta\nbeta gamma\nbeta'} />)
  fireEvent.keyDown(editorView().contentDOM, { key: 'f', ctrlKey: true })
  expect(document.activeElement).toBe(findField())
  expect(replaceField().closest('.zr-search-row')?.hasAttribute('hidden')).toBe(true)

  fireEvent.input(findField(), { target: { value: 'beta' } })
  fireEvent.keyDown(findField(), { key: 'Enter', keyCode: 13 })
  expect(selected()).toBe('6-10')
  fireEvent.keyDown(findField(), { key: 'Enter', keyCode: 13 })
  expect(selected()).toBe('11-15')
  fireEvent.keyDown(findField(), { key: 'Enter', keyCode: 13, shiftKey: true })
  expect(selected()).toBe('6-10')

  const matchCase = screen.getByRole('button', { name: 'регістр' })
  fireEvent.click(matchCase)
  expect(matchCase.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(screen.getByRole('button', { name: 'далі' }))
  expect(selected()).toBe('11-15')
  fireEvent.click(screen.getByRole('button', { name: 'назад' }))
  expect(selected()).toBe('22-26')
  fireEvent.click(screen.getByRole('button', { name: 'ціле слово' }))
  fireEvent.click(screen.getByRole('button', { name: 'регулярний вираз' }))
  fireEvent.click(matchCase)
  expect(matchCase.getAttribute('aria-pressed')).toBe('false')

  fireEvent.keyDown(findField(), { key: 'Escape', keyCode: 27 })
  expect(screen.queryByPlaceholderText('Знайти')).toBeNull()
})

test('Ctrl+H adds the replace row; Ctrl+F hides it again; × closes the panel', () => {
  installApi()
  render(<Harness initial={'one two one\none'} />)
  const view = editorView()
  fireEvent.keyDown(view.contentDOM, { key: 'h', ctrlKey: true })
  expect(replaceField().closest('.zr-search-row')?.hasAttribute('hidden')).toBe(false)
  fireEvent.input(findField(), { target: { value: 'one' } })
  fireEvent.input(replaceField(), { target: { value: '1' } })
  fireEvent.keyDown(findField(), { key: 'Enter', keyCode: 13 })
  fireEvent.keyDown(replaceField(), { key: 'Enter', keyCode: 13 })
  expect(view.state.doc.toString()).toBe('1 two one\none')
  fireEvent.click(screen.getByRole('button', { name: 'замінити' }))
  expect(view.state.doc.toString()).toBe('1 two 1\none')
  fireEvent.click(screen.getByRole('button', { name: 'замінити всі' }))
  expect(view.state.doc.toString()).toBe('1 two 1\n1')
  // other keys in the fields type as usual
  fireEvent.keyDown(replaceField(), { key: 'a', keyCode: 65 })

  fireEvent.keyDown(findField(), { key: 'f', ctrlKey: true })
  expect(replaceField().closest('.zr-search-row')?.hasAttribute('hidden')).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'закрити' }))
  expect(screen.queryByPlaceholderText('Знайти')).toBeNull()
})

test('the selected word becomes the search text, also with the panel already open', () => {
  installApi()
  render(<Harness initial={'alpha beta'} />)
  const view = editorView()
  act(() => view.dispatch({ selection: { anchor: 0, head: 5 } }))
  fireEvent.keyDown(view.contentDOM, { key: 'f', ctrlKey: true })
  expect(findField().value).toBe('alpha')
  // back in the text, as after a click there
  act(() => {
    view.focus()
    view.dispatch({ selection: { anchor: 6, head: 10 } })
  })
  fireEvent.keyDown(view.contentDOM, { key: 'f', ctrlKey: true })
  expect(findField().value).toBe('beta')
})

const bar = () => screen.queryByRole('toolbar', { name: 'Дії з виділеним' })
async function select(from: number, to: number): Promise<HTMLElement> {
  const view = editorView()
  act(() => view.dispatch({ selection: { anchor: from, head: to } }))
  // the bar waits for the selection to rest
  expect(bar()).toBeNull()
  return waitFor(() => screen.getByRole('toolbar', { name: 'Дії з виділеним' }))
}
const press = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }))
}
const text = (): string => editorView().state.doc.toString()

test('a selection that rests gets a bar of actions; typing, Esc or an empty selection hide it', async () => {
  installApi()
  render(<Harness initial={'перший\nдругий'} />)
  const view = editorView()
  await select(0, 6)
  for (const name of ['Задача', 'Тег', 'Дата', 'Доступ', 'Посилання', 'Заголовок'])
    expect(screen.getByRole('button', { name }).getAttribute('title')).toBeTruthy()
  act(() => view.dispatch({ changes: { from: 0, insert: 'x' } }))
  expect(bar()).toBeNull()

  await select(0, 3)
  // a press on a button leaves the selection in the editor
  const pressed = fireEvent.mouseDown(screen.getByRole('button', { name: 'Задача' }))
  expect(pressed).toBe(false)
  fireEvent.keyDown(view.contentDOM, { key: 'Escape' })
  expect(bar()).toBeNull()

  await select(0, 3)
  act(() => view.dispatch({ selection: { anchor: 2 } }))
  expect(bar()).toBeNull()
})

test('Task and Heading switch their marker on every selected line', async () => {
  installApi()
  render(<Harness initial={'купити\n- [ ] продати\nінше'} />)
  await select(2, 12)
  press('Задача')
  expect(text()).toBe('- [ ] купити\n- [ ] продати\nінше')
  expect(bar()).toBeNull()
  await select(8, 20)
  press('Задача')
  expect(text()).toBe('купити\nпродати\nінше')

  await select(0, 3)
  press('Заголовок')
  expect(text()).toBe('## купити\nпродати\nінше')
  await select(4, 5)
  press('Заголовок')
  expect(text()).toBe('купити\nпродати\nінше')
})

test('Tag opens the tag menu for the first selected line', async () => {
  installApi()
  render(<Harness initial={'ідея про сайт\nдеталі'} />)
  await select(0, 20)
  press('Тег')
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /ідея/ }))
  expect(text()).toBe('ідея про сайт #ідея\nдеталі')
})

test('Date puts the picked day at the end of the first selected line', async () => {
  installApi()
  render(<Harness initial={'здати звіт \nдеталі'} />)
  await select(0, 5)
  const picker = screen.getByLabelText('День') as HTMLInputElement & { showPicker: () => void }
  picker.showPicker = vi.fn()
  press('Дата')
  expect(picker.showPicker).toHaveBeenCalled()
  fireEvent.change(picker, { target: { value: '2026-12-20' } })
  expect(text()).toBe('здати звіт @2026-12-20\nдеталі')

  await select(24, 26)
  fireEvent.change(screen.getByLabelText('День'), { target: { value: '2027-01-05' } })
  expect(text()).toBe('здати звіт @2026-12-20\nдеталі @2027-01-05')
})

test('Access turns the selected lines into a block of their own with hidden values', async () => {
  installApi()
  render(<Harness initial={'сервер\nhost: a.example\npassword: s3cret\nдалі'} />)
  await select(8, 30)
  press('Доступ')
  expect(text()).toBe('сервер\n\n#доступи\nhost: a.example\npassword: s3cret\n\nдалі')
  act(() => editorView().dispatch({ selection: { anchor: 0 } }))
  expect(document.querySelectorAll('.zr-secret')).toHaveLength(2)

  await act(() => i18n.changeLanguage('en'))
  try {
    const view = editorView()
    act(() =>
      view.dispatch({
        changes: { from: 0, to: text().length, insert: 'token: x' },
        selection: { anchor: 0, head: 3 }
      })
    )
    await waitFor(() => screen.getByRole('toolbar', { name: 'Selection actions' }))
    press('Secret')
    expect(text()).toBe('#secrets\ntoken: x')
  } finally {
    await act(() => i18n.changeLanguage('uk'))
  }
})

test('Link wraps one line in [[ ]] and offers project names when there is no such project', async () => {
  installApi()
  render(<Harness initial={'див. Сайт і Сер'} />)
  await select(5, 9)
  press('Посилання')
  expect(text()).toBe('див. [[Сайт]] і Сер')

  await select(16, 19)
  press('Посилання')
  expect(text()).toBe('див. [[Сайт]] і [[Сер]]')
  await waitFor(() => expect(document.querySelector('.cm-tooltip-autocomplete')).toBeTruthy())

  act(() => editorView().dispatch({ changes: { from: 0, insert: 'а\n' } }))
  await select(0, 5)
  expect(screen.getByRole('button', { name: 'Посилання' }).hasAttribute('disabled')).toBe(true)
})
