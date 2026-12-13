import {
  type Extension,
  RangeSetBuilder,
  StateEffect,
  StateField,
  type Text
} from '@codemirror/state'
import {
  Decoration,
  type DecorationSet,
  EditorView,
  GutterMarker,
  gutter,
  MatchDecorator,
  ViewPlugin,
  type ViewUpdate
} from '@codemirror/view'
import { daysUntil, EXPIRY_WARNING_DAYS, findDates, localToday } from '../../../shared/dates'
import { headings } from '../../../shared/outline'
import { isSecretTag } from '../../../shared/secrets'
import { lineTags, TAG_RE, tagBlocks, taskState, toggleTask } from '../../../shared/tags'
import type { TagStyle } from '../../../shared/types'
import i18n from '../i18n'
import { languageChanged } from './secretMask'

type Options = {
  styles: () => TagStyle[]
  onGutterMenu: (line: number, x: number, y: number) => void
}

type LineInfo = { task: 'open' | 'done' | null; tag: string | null; blockTag: string | null }

/** Dispatch to redraw tag colors and icons after styles change. */
export const refreshStyles = StateEffect.define<TagStyle[]>()
/** Briefly highlight a 0-based line. */
export const flashLine = StateEffect.define<number | null>()

// computed per visible line on demand: scanning the whole document on every keystroke lags on big notes
function lineInfoAt(doc: Text, n: number): LineInfo {
  const text = doc.line(n).text
  const tag = lineTags(text)[0] ?? null
  let blockTag: string | null = null
  if (!tag) {
    for (let i = n - 1; i >= 1; i--) {
      const above = doc.line(i).text
      if (above.trim() === '') break
      blockTag = lineTags(above)[0] ?? null
      if (blockTag) break
    }
  }
  return { task: taskState(text), tag, blockTag }
}

const colorOf = (styles: TagStyle[], tag: string): string =>
  styles.find((s) => s.name === tag)?.color || 'var(--muted)'

class NotchMarker extends GutterMarker {
  constructor(
    readonly kind: 'open' | 'done' | 'tag' | 'bar',
    readonly icon: string,
    readonly color: string,
    readonly title = ''
  ) {
    super()
  }

  eq(other: NotchMarker): boolean {
    return (
      other.kind === this.kind &&
      other.icon === this.icon &&
      other.color === this.color &&
      other.title === this.title
    )
  }

  toDOM(): Node {
    const el = document.createElement('span')
    el.className = `zr-mark zr-mark-${this.kind}`
    el.style.setProperty('--tag-color', this.color)
    el.textContent = this.icon
    if (this.title) el.title = this.title
    return el
  }
}

function notchGutter(opts: Options): Extension {
  return gutter({
    class: 'zr-gutter',
    renderEmptyElements: true,
    lineMarker(view, block) {
      const info = lineInfoAt(view.state.doc, view.state.doc.lineAt(block.from).number)
      const styles = opts.styles()
      if (info.task)
        return new NotchMarker(
          info.task,
          info.task === 'open' ? '☐' : '☑',
          '',
          i18n.t('editor.toggleTask')
        )
      if (info.tag) {
        const style = styles.find((s) => s.name === info.tag)
        return new NotchMarker('tag', style?.icon ?? '#', colorOf(styles, info.tag))
      }
      if (info.blockTag) return new NotchMarker('bar', '', colorOf(styles, info.blockTag))
      return null
    },
    lineMarkerChange: (u) =>
      u.docChanged ||
      u.transactions.some((t) =>
        t.effects.some((e) => e.is(refreshStyles) || e.is(languageChanged))
      ),
    initialSpacer: () => new NotchMarker('tag', '☐', ''),
    domEventHandlers: {
      mousedown(view, block, event) {
        const line = view.state.doc.lineAt(block.from)
        if (taskState(line.text)) {
          view.dispatch({
            changes: { from: line.from, to: line.to, insert: toggleTask(line.text) }
          })
        } else {
          const e = event as MouseEvent
          opts.onGutterMenu(line.number - 1, e.clientX, e.clientY)
        }
        return true
      }
    }
  })
}

function tagChips(opts: Options): Extension {
  const decorator = new MatchDecorator({
    regexp: new RegExp(TAG_RE.source, TAG_RE.flags),
    decoration: (m) =>
      Decoration.mark({
        class: 'zr-chip',
        attributes: { style: `--tag-color: ${colorOf(opts.styles(), m[1].toLowerCase())}` }
      })
  })
  return ViewPlugin.fromClass(
    class {
      chips: DecorationSet
      constructor(view: EditorView) {
        this.chips = decorator.createDeco(view)
      }
      update(u: ViewUpdate): void {
        const restyle = u.transactions.some((t) => t.effects.some((e) => e.is(refreshStyles)))
        this.chips = restyle ? decorator.createDeco(u.view) : decorator.updateDeco(u, this.chips)
      }
    },
    { decorations: (v) => v.chips }
  )
}

const doneLine = Decoration.line({ class: 'zr-done' })

const doneTasks = ViewPlugin.fromClass(
  class {
    lines: DecorationSet
    constructor(view: EditorView) {
      this.lines = this.build(view)
    }
    update(u: ViewUpdate): void {
      if (u.docChanged || u.viewportChanged) this.lines = this.build(u.view)
    }
    build(view: EditorView): DecorationSet {
      const builder = new RangeSetBuilder<Decoration>()
      for (const { from, to } of view.visibleRanges) {
        for (let pos = from; pos <= to; ) {
          const line = view.state.doc.lineAt(pos)
          if (taskState(line.text) === 'done') builder.add(line.from, line.from, doneLine)
          pos = line.to + 1
        }
      }
      return builder.finish()
    }
  },
  { decorations: (v) => v.lines }
)

const dateMark = Decoration.mark({ class: 'zr-date' })
const overdueMark = Decoration.mark({ class: 'zr-date zr-date-overdue' })
const todayMark = Decoration.mark({ class: 'zr-date zr-date-today' })
const soonMark = Decoration.mark({ class: 'zr-date zr-date-soon' })

function dateDecoration(iso: string, today: string, task: boolean, secret: boolean): Decoration {
  if (!task && !secret) return dateMark
  if (iso < today) return overdueMark
  if (task && iso === today) return todayMark
  if (secret && daysUntil(iso, today) <= EXPIRY_WARNING_DAYS) return soonMark
  return dateMark
}

const taskDates = ViewPlugin.fromClass(
  class {
    dates: DecorationSet
    constructor(view: EditorView) {
      this.dates = this.build(view)
    }
    update(u: ViewUpdate): void {
      if (u.docChanged || u.viewportChanged) this.dates = this.build(u.view)
    }
    build(view: EditorView): DecorationSet {
      const today = localToday()
      const builder = new RangeSetBuilder<Decoration>()
      for (const { from, to } of view.visibleRanges) {
        for (let pos = from; pos <= to; ) {
          const line = view.state.doc.lineAt(pos)
          const state = taskState(line.text)
          // the tag line of a secrets block may say when the secret expires
          const secret = lineTags(line.text).some(isSecretTag)
          if (state || secret)
            for (const d of findDates(line.text))
              builder.add(
                line.from + d.from,
                line.from + d.to,
                dateDecoration(d.iso, today, state === 'open', secret)
              )
          pos = line.to + 1
        }
      }
      return builder.finish()
    }
  },
  { decorations: (v) => v.dates }
)

const flashed = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    for (const e of tr.effects) {
      if (!e.is(flashLine)) continue
      if (e.value === null) return Decoration.none
      const line = tr.state.doc.line(e.value + 1)
      return Decoration.set([Decoration.line({ class: 'zr-flash' }).range(line.from)])
    }
    return tr.docChanged ? deco.map(tr.changes) : deco
  },
  provide: (f) => EditorView.decorations.from(f)
})

/** Classes of whole lines: markdown headings and the lines of #доступи blocks. */
function lineClasses(doc: Text): Map<number, string> {
  const content = doc.toString()
  const classes = new Map<number, string>()
  for (const h of headings(content)) classes.set(h.line, 'zr-heading')
  for (const b of tagBlocks(content)) {
    if (!isSecretTag(b.tag)) continue
    for (let i = b.startLine; i <= b.endLine; i++) {
      const edge = [i === b.startLine && 'zr-secret-first', i === b.endLine && 'zr-secret-last']
      classes.set(i, ['zr-secret-line', ...edge.filter(Boolean)].join(' '))
    }
  }
  return classes
}

const blockLines = ViewPlugin.fromClass(
  class {
    lines: DecorationSet
    constructor(view: EditorView) {
      this.lines = this.build(view)
    }
    update(u: ViewUpdate): void {
      if (u.docChanged) this.lines = this.build(u.view)
    }
    build(view: EditorView): DecorationSet {
      const builder = new RangeSetBuilder<Decoration>()
      const classes = [...lineClasses(view.state.doc)].sort(([a], [b]) => a - b)
      for (const [line, cls] of classes)
        builder.add(
          view.state.doc.line(line + 1).from,
          view.state.doc.line(line + 1).from,
          Decoration.line({ class: cls })
        )
      return builder.finish()
    }
  },
  { decorations: (v) => v.lines }
)

const theme = EditorView.theme({
  '&': { height: '100%', backgroundColor: 'var(--surface)', color: 'var(--text)' },
  '.cm-scroller': { fontFamily: 'var(--note-font)', lineHeight: '1.6' },
  '.cm-content': { padding: '16px 0', caretColor: 'var(--accent)' },
  // drawSelection paints its own cursor, black by default
  '.cm-cursor, .cm-dropCursor': { borderLeft: '2px solid var(--accent)' },
  '.cm-line': { padding: '0 24px 0 10px' },
  '.cm-gutters': { backgroundColor: 'var(--surface)', border: 'none', color: 'var(--muted)' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'transparent' },
  '.cm-panels': { backgroundColor: 'var(--panel)', color: 'var(--text)' },
  '.cm-panels-top': { borderBottom: '1px solid var(--border)' },
  // must outweigh the light-theme colour the editor's own focused rule has, or light text vanishes on it
  '&.cm-editor.cm-focused > .cm-scroller > .cm-layer.cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground':
    { backgroundColor: 'var(--selection)' }
})

export function zarubkaExtensions(opts: Options): Extension[] {
  return [notchGutter(opts), tagChips(opts), doneTasks, taskDates, blockLines, flashed, theme]
}
