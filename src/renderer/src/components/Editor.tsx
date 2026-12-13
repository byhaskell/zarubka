import { markdown } from '@codemirror/lang-markdown'
import { highlightSelectionMatches } from '@codemirror/search'
import { Compartment, EditorState, type Extension } from '@codemirror/state'
import { EditorView, keymap, lineNumbers } from '@codemirror/view'
import { minimalSetup } from 'codemirror'
import { useCallback, useEffect, useRef, useState } from 'react'
import { addTaskMarker, lineTags, nextTagLine, toggleTagOnLine } from '../../../shared/tags'
import { attachmentRef } from '../../../shared/attachments'
import { secretRanges } from '../../../shared/secrets'
import type { Attachments, TagStyle } from '../../../shared/types'
import { attachmentImages, setAttachments } from '../editor/attachments'
import { generatePassword } from '../editor/generatePassword'
import { linksChanged, projectLinks } from '../editor/projectLinks'
import { findAndReplace } from '../editor/searchPanel'
import { languageChanged, secretMask } from '../editor/secretMask'
import { flashLine, refreshStyles, zarubkaExtensions } from '../editor/zarubkaExtensions'
import { GutterMenu } from './GutterMenu'
import { SelectionBar } from './SelectionBar'
import { SECRET_TAG, SECRET_TAG_EN } from '../../../shared/secrets'
import {
  addDate,
  firstSelectedLine,
  isOneLine,
  makeSecret,
  toggleHeadings,
  toggleTasks,
  wrapLink
} from '../editor/selectionActions'
import { ImageOverlay } from './ImageOverlay'
import { QrOverlay } from './QrOverlay'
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
  /** Where the cursor was left last time. */
  cursor?: number
  /** The cursor once it rests, and where it is when the editor closes. */
  onCursor: (pos: number) => void
  /** Full labels of all projects, for `[[` completion. */
  links: string[]
  linkExists: (name: string) => boolean
  onOpenLink: (name: string) => void
}

const FLASH_MS = 1500
const CURSOR_REST_MS = 1000
const SELECTION_REST_MS = 500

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

/** A remembered cursor, moved off a hidden value: opening the vault must not show a secret. */
function restoredCursor(content: string, cursor = 0): number {
  const pos = Math.min(cursor, content.length)
  const hidden = new Set(secretRanges(content).map((r) => r.line))
  let line = content.slice(0, pos).split('\n').length - 1
  if (!hidden.has(line)) return pos
  // the tag line of the block is never hidden, so this stops at it
  while (hidden.has(line)) line--
  return content
    .split('\n')
    .slice(0, line)
    .reduce((offset, text) => offset + text.length + 1, 0)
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
  const [qrValue, setQrValue] = useState<string | null>(null)
  // stable, so a re-render does not restart the overlay's one-minute timer
  const closeQr = useCallback(() => setQrValue(null), [])
  const [bar, setBar] = useState<{ x: number; y: number; canLink: boolean } | null>(null)

  useEffect(() => {
    latest.current = props
  })

  useEffect(() => {
    const content = latest.current.content
    const start = restoredCursor(content, latest.current.cursor)
    let resting: number | undefined
    let selectionResting: number | undefined
    const showBar = (): void => {
      const { from } = v.state.selection.main
      const at = v.coordsAtPos(from) ?? v.contentDOM.getBoundingClientRect()
      setBar({ x: at.left, y: at.top, canLink: isOneLine(v) })
    }
    const reportCursor = (): void => {
      window.clearTimeout(resting)
      resting = undefined
      latest.current.onCursor(v.state.selection.main.head)
    }
    const v = new EditorView({
      parent: host.current as HTMLDivElement,
      doc: content,
      selection: { anchor: start },
      extensions: [
        minimalSetup,
        lineNumbers(),
        markdownCompartment.of(latest.current.markdown ? markdown() : []),
        EditorView.lineWrapping,
        findAndReplace(),
        highlightSelectionMatches(),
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
        secretMask({
          onCopy: (value) => window.zarubka.copySecret(value),
          onQr: setQrValue
        }),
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
          if (u.selectionSet) {
            window.clearTimeout(resting)
            resting = window.setTimeout(reportCursor, CURSOR_REST_MS)
          }
          if (u.docChanged || u.selectionSet) {
            window.clearTimeout(selectionResting)
            setBar(null)
            if (!u.state.selection.main.empty)
              selectionResting = window.setTimeout(showBar, SELECTION_REST_MS)
          }
        })
      ]
    })
    view.current = v
    if (start > 0) v.dispatch({ effects: EditorView.scrollIntoView(start, { y: 'center' }) })
    return () => {
      if (resting !== undefined) reportCursor()
      window.clearTimeout(selectionResting)
      v.destroy()
    }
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

  const runOnSelection = (fn: (v: EditorView) => void): void => {
    const v = view.current as EditorView
    fn(v)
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
      {bar && (
        <SelectionBar
          x={bar.x}
          y={bar.y}
          canLink={bar.canLink}
          onTask={() => runOnSelection(toggleTasks)}
          onTag={() => {
            setBar(null)
            setMenu({ line: firstSelectedLine(view.current as EditorView), x: bar.x, y: bar.y })
          }}
          onDate={(iso) => runOnSelection((v) => addDate(v, iso))}
          onSecret={() =>
            runOnSelection((v) => makeSecret(v, language === 'en' ? SECRET_TAG_EN : SECRET_TAG))
          }
          onLink={() => runOnSelection((v) => wrapLink(v, props.linkExists))}
          onHeading={() => runOnSelection(toggleHeadings)}
        />
      )}
      {openImage && <ImageOverlay src={openImage} onClose={() => setOpenImage(null)} />}
      {qrValue !== null && <QrOverlay value={qrValue} onClose={closeQr} />}
    </div>
  )
}
