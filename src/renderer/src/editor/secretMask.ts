import { type Extension, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state'
import {
  Decoration,
  type DecorationSet,
  type EditorView,
  ViewPlugin,
  type ViewUpdate,
  WidgetType
} from '@codemirror/view'
import { type SecretRange, secretRanges } from '../../../shared/secrets'
import i18n from '../i18n'

const setHoverLine = StateEffect.define<number | null>()

/** Dispatch after the interface language changed: widgets with text are rebuilt. */
export const languageChanged = StateEffect.define<null>()

const secrets = StateField.define<SecretRange[]>({
  create: (state) => secretRanges(state.doc.toString()),
  update: (value, tr) => (tr.docChanged ? secretRanges(tr.state.doc.toString()) : value)
})

export const hoverLine = StateField.define<number | null>({
  create: () => null,
  update: (value, tr) => {
    for (const e of tr.effects) if (e.is(setHoverLine)) return e.value
    return value
  }
})

// fixed width: the number of dots must not reveal how long a password is
class Dots extends WidgetType {
  eq(): boolean {
    return true
  }
  toDOM(): HTMLElement {
    const el = document.createElement('span')
    el.className = 'zr-secret'
    el.textContent = '••••••••'
    return el
  }
}

class CopyButton extends WidgetType {
  constructor(
    readonly value: string,
    readonly label: string,
    readonly onCopy: (value: string) => Promise<void>
  ) {
    super()
  }
  eq(other: CopyButton): boolean {
    return other.value === this.value && other.label === this.label
  }
  toDOM(): HTMLElement {
    const el = document.createElement('button')
    el.className = 'zr-copy'
    el.type = 'button'
    el.title = this.label
    el.setAttribute('aria-label', this.label)
    el.textContent = '⧉'
    el.addEventListener('mousedown', (e) => {
      e.preventDefault()
      this.onCopy(this.value).then(
        () => (el.textContent = '✓'),
        () => (el.textContent = '!')
      )
      setTimeout(() => (el.textContent = '⧉'), 1200)
    })
    return el
  }
  ignoreEvent(): boolean {
    return true
  }
}

function build(view: EditorView, onCopy: (value: string) => Promise<void>): DecorationSet {
  const { state } = view
  const cursorLines = new Set(state.selection.ranges.map((r) => state.doc.lineAt(r.head).number))
  const hovered = state.field(hoverLine)
  const label = i18n.t('editor.copyValue')
  const builder = new RangeSetBuilder<Decoration>()
  for (const s of state.field(secrets)) {
    const line = state.doc.line(s.line + 1)
    if (!cursorLines.has(line.number) && hovered !== line.number)
      builder.add(line.from + s.from, line.from + s.to, Decoration.replace({ widget: new Dots() }))
    builder.add(
      line.to,
      line.to,
      Decoration.widget({ widget: new CopyButton(s.value, label, onCopy), side: 1 })
    )
  }
  return builder.finish()
}

/** Masks values in #доступи blocks; the line under the cursor or the mouse shows them. */
export function secretMask(onCopy: (value: string) => Promise<void>): Extension {
  const plugin = ViewPlugin.fromClass(
    class {
      decorations: DecorationSet
      constructor(view: EditorView) {
        this.decorations = build(view, onCopy)
      }
      update(u: ViewUpdate): void {
        const hoverChanged = u.startState.field(hoverLine) !== u.state.field(hoverLine)
        const relabel = u.transactions.some((t) => t.effects.some((e) => e.is(languageChanged)))
        if (u.docChanged || u.selectionSet || hoverChanged || relabel)
          this.decorations = build(u.view, onCopy)
      }
    },
    {
      decorations: (v) => v.decorations,
      eventHandlers: {
        mousemove(event, view) {
          const pos = view.posAtCoords({ x: event.clientX, y: event.clientY })
          const line = pos === null ? null : view.state.doc.lineAt(pos).number
          if (line !== view.state.field(hoverLine))
            view.dispatch({ effects: setHoverLine.of(line) })
        },
        mouseleave(_event, view) {
          if (view.state.field(hoverLine) !== null)
            view.dispatch({ effects: setHoverLine.of(null) })
        }
      }
    }
  )
  return [secrets, hoverLine, plugin]
}
