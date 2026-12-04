import { markdown } from '@codemirror/lang-markdown'
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search'
import { Compartment, EditorState, type Extension } from '@codemirror/state'
import { EditorView, keymap, lineNumbers } from '@codemirror/view'
import { minimalSetup } from 'codemirror'
import { useEffect, useRef, useState } from 'react'
import { addTaskMarker, lineTags, nextTagLine, toggleTagOnLine } from '../../../shared/tags'
import { attachmentRef } from '../../../shared/attachments'
import type { Attachments, TagStyle } from '../../../shared/types'
import { attachmentImages, setAttachments } from '../editor/attachments'
import { generatePassword } from '../editor/generatePassword'
import { linksChanged, projectLinks } from '../editor/projectLinks'
import { languageChanged, secretMask } from '../editor/secretMask'
import { flashLine, refreshStyles, zarubkaExtensions } from '../editor/zarubkaExtensions'
import { GutterMenu } from './GutterMenu'
import { ImageOverlay } from './ImageOverlay'
import { useTranslation } from 'react-i18next'
import i18n from '../i18n'

type Props = {
  content: string
  line?: number
  nonce?: number
  styles: TagStyle[]
  tags: string[]
  markdown: boolean
  attachments: Attachments
  /** The id of the stored image, or null if it could not be stored. */
  onImage: (file: File) => Promise<string | null>
  onChange: (content: string) => void
  /** Full labels of all projects, for `[[` completion. */
  links: string[]
  linkExists: (name: string) => boolean
  onOpenLink: (name: string) => void
}

const FLASH_MS = 1500

const searchPhrases = (lng: string): Extension =>
  EditorState.phrases.of(i18n.t('editor.search', { lng, returnObjects: true }))

/** Text wins when both are on the clipboard: Office and browsers put a picture of copied text there too. */
function pastedImage(data: DataTransfer | null): File | undefined {
  if (!data || data.types.includes('text/plain')) return undefined
  return [...data.files].find((f) => f.type.startsWith('image/'))
}

function pasteImage(
  event: ClipboardEvent,
  v: EditorView,
  onImage: (file: File) => Promise<string | null>
): boolean {
  const file = pastedImage(event.clipboardData)
  if (!file) return false
  onImage(file).then((id) => {
    if (!id) return
    const { from, to } = v.state.selection.main
    const ref = attachmentRef(id)
    // no blank line around the reference: it would end a tag block such as #доступи
    const before = from > v.state.doc.lineAt(from).from ? '\n' : ''
    const after = to < v.state.doc.lineAt(to).to ? '\n' : ''
    const insert = `${before}${ref}${after}`
    v.dispatch({ changes: { from, to, insert }, selection: { anchor: from + insert.length } })
  })
  return true
}

function goToLine(v: EditorView, index: number): void {
  const line = v.state.doc.line(index + 1)
  v.dispatch({
    selection: { anchor: line.from },
    effects: EditorView.scrollIntoView(line.from, { y: 'center' })
  })
  v.focus()
}

/** Moves the cursor to the next tagged line (or the next one with this tag), wrapping around. */
function jumpToTag(v: EditorView, step: 1 | -1, tag?: string): boolean {
  const from = v.state.doc.lineAt(v.state.selection.main.head).number - 1
  const next = nextTagLine(v.state.doc.toString().split('\n'), from, step, tag)
  if (next !== null) goToLine(v, next)
  return true
}

export function Editor(props: Props): React.JSX.Element {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const [markdownCompartment] = useState(() => new Compartment())
  const [phrasesCompartment] = useState(() => new Compartment())
  const { language } = useTranslation().i18n
  const latest = useRef(props)
  const [menu, setMenu] = useState<{ line: number; x: number; y: number } | null>(null)
  const [openImage, setOpenImage] = useState<string | null>(null)

  useEffect(() => {
    latest.current = props
  })

  useEffect(() => {
    const v = new EditorView({
      parent: host.current as HTMLDivElement,
      doc: latest.current.content,
      extensions: [
        minimalSetup,
        lineNumbers(),
        markdownCompartment.of(latest.current.markdown ? markdown() : []),
        EditorView.lineWrapping,
        search({ top: true }),
        highlightSelectionMatches(),
        keymap.of(searchKeymap),
        keymap.of([
          { key: 'Mod-Alt-]', run: (v) => jumpToTag(v, 1) },
          { key: 'Mod-Alt-[', run: (v) => jumpToTag(v, -1) },
          {
            key: 'Mod-Alt-p',
            run: (v) => {
              v.dispatch(v.state.replaceSelection(generatePassword()))
              return true
            }
          }
        ]),
        phrasesCompartment.of(searchPhrases(i18n.language)),
        secretMask((value) => window.zarubka.copySecret(value)),
        projectLinks({
          names: () => latest.current.links,
          exists: (name) => latest.current.linkExists(name),
          open: (name) => latest.current.onOpenLink(name)
        }),
        attachmentImages(setOpenImage),
        EditorView.domEventHandlers({
          paste: (event, v) => pasteImage(event, v, (file) => latest.current.onImage(file))
        }),
        zarubkaExtensions({
          styles: () => latest.current.styles,
          onGutterMenu: (line, x, y) => setMenu({ line, x, y })
        }),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) latest.current.onChange(u.state.doc.toString())
        })
      ]
    })
    view.current = v
    return () => v.destroy()
  }, [markdownCompartment, phrasesCompartment])

  useEffect(() => {
    const v = view.current
    if (v && v.state.doc.toString() !== props.content)
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: props.content } })
  }, [props.content])

  useEffect(() => {
    view.current?.dispatch({
      effects: markdownCompartment.reconfigure(props.markdown ? markdown() : [])
    })
  }, [props.markdown, markdownCompartment])

  useEffect(() => {
    view.current?.dispatch({ effects: refreshStyles.of(props.styles) })
  }, [props.styles])

  // reconfigured in place: a new editor would lose the undo history
  useEffect(() => {
    view.current?.dispatch({
      effects: [phrasesCompartment.reconfigure(searchPhrases(language)), languageChanged.of(null)]
    })
  }, [language, phrasesCompartment])

  useEffect(() => {
    view.current?.dispatch({ effects: setAttachments.of(props.attachments) })
  }, [props.attachments])

  useEffect(() => {
    view.current?.dispatch({ effects: linksChanged.of(props.links) })
  }, [props.links])

  useEffect(() => {
    const v = view.current
    // nonce marks a jump request, so asking for the same line again still jumps
    if (!v || props.nonce === undefined || props.line === undefined) return
    if (props.line >= v.state.doc.lines) return
    const line = v.state.doc.line(props.line + 1)
    v.dispatch({
      selection: { anchor: line.from },
      effects: [EditorView.scrollIntoView(line.from, { y: 'center' }), flashLine.of(props.line)]
    })
    v.focus()
    const timer = window.setTimeout(() => v.dispatch({ effects: flashLine.of(null) }), FLASH_MS)
    return () => window.clearTimeout(timer)
  }, [props.line, props.nonce])

  const editLine = (index: number, fn: (text: string) => string): void => {
    const v = view.current as EditorView
    const line = v.state.doc.line(index + 1)
    v.dispatch({ changes: { from: line.from, to: line.to, insert: fn(line.text) } })
    setMenu(null)
    v.focus()
  }

  const lines = props.content.split('\n')
  const menuLine = menu ? (lines[menu.line] ?? '') : ''

  return (
    <div className="editor">
      <div className="editor-host" ref={host} />
      {menu && (
        <GutterMenu
          x={menu.x}
          y={menu.y}
          tags={props.tags}
          lineTags={lineTags(menuLine)}
          nextTags={lineTags(menuLine).filter(
            (tag) => menu && nextTagLine(lines, menu.line, 1, tag) !== null
          )}
          styles={props.styles}
          onTask={() => editLine(menu.line, addTaskMarker)}
          onTag={(tag) => editLine(menu.line, (text) => toggleTagOnLine(text, tag))}
          onPassword={() =>
            editLine(
              menu.line,
              (text) =>
                `${text}${text === '' || text.endsWith(' ') ? '' : ' '}${generatePassword()}`
            )
          }
          onNext={(tag) => {
            setMenu(null)
            // offered only for tags with another block, so there is a line to go to
            goToLine(view.current as EditorView, nextTagLine(lines, menu.line, 1, tag) as number)
          }}
          onClose={() => setMenu(null)}
        />
      )}
      {openImage && <ImageOverlay src={openImage} onClose={() => setOpenImage(null)} />}
    </div>
  )
}
