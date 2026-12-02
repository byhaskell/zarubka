import { type Extension, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state'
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
import { lineTags, TAG_RE, tagBlocks, taskState, toggleTask } from '../../../shared/tags'
import type { TagStyle } from '../../../shared/types'

type Options = {
  styles: () => TagStyle[]
  onGutterMenu: (line: number, x: number, y: number) => void
}

type LineInfo = { task: 'open' | 'done' | null; tag: string | null; blockTag: string | null }

/** Dispatch to redraw tag colors and icons after styles change. */
export const refreshStyles = StateEffect.define<null>()
/** Briefly highlight a 0-based line. */
export const flashLine = StateEffect.define<number | null>()

const lineInfo = StateField.define<Map<number, LineInfo>>({
  create: (state) => computeInfo(state.doc.toString()),
  update: (value, tr) => (tr.docChanged ? computeInfo(tr.state.doc.toString()) : value)
})

function computeInfo(content: string): Map<number, LineInfo> {
  const info = new Map<number, LineInfo>()
  const get = (n: number): LineInfo => {
    if (!info.has(n)) info.set(n, { task: null, tag: null, blockTag: null })
    return info.get(n)!
  }
  content.split('\n').forEach((line, i) => {
    const task = taskState(line)
    const tag = lineTags(line)[0] ?? null
    if (task || tag) Object.assign(get(i + 1), { task, tag })
  })
  for (const b of tagBlocks(content))
    for (let n = b.startLine + 2; n <= b.endLine + 1; n++)
      if (!get(n).blockTag) get(n).blockTag = b.tag
  return info
}

const colorOf = (styles: TagStyle[], tag: string): string =>
  styles.find((s) => s.name === tag)?.color || 'var(--muted)'

class NotchMarker extends GutterMarker {
  constructor(
    readonly kind: 'open' | 'done' | 'tag' | 'bar',
    readonly icon: string,
    readonly color: string
  ) {
    super()
  }

  eq(other: NotchMarker): boolean {
    return other.kind === this.kind && other.icon === this.icon && other.color === this.color
  }

  toDOM(): Node {
    const el = document.createElement('span')
    el.className = `zr-mark zr-mark-${this.kind}`
    el.style.setProperty('--tag-color', this.color)
    el.textContent = this.icon
    if (this.kind === 'open' || this.kind === 'done') el.title = 'Позначити виконаною / невиконаною'
    return el
  }
}

function notchGutter(opts: Options): Extension {
  return gutter({
    class: 'zr-gutter',
    renderEmptyElements: true,
    lineMarker(view, block) {
      const n = view.state.doc.lineAt(block.from).number
      const info = view.state.field(lineInfo).get(n)
      if (!info) return null
      const styles = opts.styles()
      if (info.task) return new NotchMarker(info.task, info.task === 'open' ? '☐' : '☑', '')
      if (info.tag) {
        const style = styles.find((s) => s.name === info.tag)
        return new NotchMarker('tag', style?.icon ?? '#', colorOf(styles, info.tag))
      }
      if (info.blockTag) return new NotchMarker('bar', '', colorOf(styles, info.blockTag))
      return null
    },
    lineMarkerChange: (u) =>
      u.docChanged || u.transactions.some((t) => t.effects.some((e) => e.is(refreshStyles))),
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
        for (let pos = from; pos <= to;) {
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

const theme = EditorView.theme({
  '&': { height: '100%', backgroundColor: 'var(--surface)', color: 'var(--text)' },
  '.cm-scroller': { fontFamily: 'var(--note-font)', lineHeight: '1.6' },
  '.cm-content': { padding: '16px 0', caretColor: 'var(--accent)' },
  '.cm-line': { padding: '0 24px 0 10px' },
  '.cm-gutters': { backgroundColor: 'var(--surface)', border: 'none', color: 'var(--muted)' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'transparent' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
    backgroundColor: 'color-mix(in srgb, var(--accent) 25%, transparent)'
  }
})

export function zarubkaExtensions(opts: Options): Extension[] {
  return [lineInfo, notchGutter(opts), tagChips(opts), doneTasks, flashed, theme]
}
