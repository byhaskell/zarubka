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
import { parseTotp, secondsLeft, type Totp, totpCode } from '../../../shared/totp'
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

function copyButton(label: string, copy: () => Promise<void>): HTMLButtonElement {
  const el = document.createElement('button')
  el.className = 'zr-copy'
  el.type = 'button'
  el.title = label
  el.setAttribute('aria-label', label)
  el.textContent = '⧉'
  el.addEventListener('mousedown', (e) => {
    e.preventDefault()
    copy().then(
      () => (el.textContent = '✓'),
      () => (el.textContent = '!')
    )
    setTimeout(() => (el.textContent = '⧉'), 1200)
  })
  return el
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
    return copyButton(this.label, () => this.onCopy(this.value))
  }
  ignoreEvent(): boolean {
    return true
  }
}

class QrButton extends WidgetType {
  constructor(
    readonly value: string,
    readonly label: string,
    readonly onQr: (value: string) => void
  ) {
    super()
  }
  eq(other: QrButton): boolean {
    return other.value === this.value && other.label === this.label
  }
  toDOM(): HTMLElement {
    const el = document.createElement('button')
    el.className = 'zr-qr'
    el.type = 'button'
    el.title = this.label
    el.setAttribute('aria-label', this.label)
    el.textContent = 'QR'
    el.addEventListener('mousedown', (e) => {
      e.preventDefault()
      this.onQr(this.value)
    })
    return el
  }
}

const timers = new WeakMap<HTMLElement, ReturnType<typeof setInterval>>()

/** The current 2FA code of a key, hidden like the key itself, with seconds left and a copy button. */
class TotpCode extends WidgetType {
  constructor(
    readonly value: string,
    readonly totp: Totp,
    readonly revealed: boolean,
    readonly label: string,
    readonly onCopy: (value: string) => Promise<void>
  ) {
    super()
  }
  eq(other: TotpCode): boolean {
    return (
      other.value === this.value && other.revealed === this.revealed && other.label === this.label
    )
  }
  toDOM(): HTMLElement {
    const el = document.createElement('span')
    el.className = 'zr-totp'
    const code = document.createElement('span')
    code.className = 'zr-totp-code'
    code.textContent = '••• •••'
    const left = document.createElement('span')
    left.className = 'zr-totp-left'
    const refresh = (): void => {
      const now = Date.now()
      left.textContent = i18n.t('editor.totpSeconds', { n: secondsLeft(this.totp, now) })
      if (this.revealed)
        totpCode(this.totp, now).then((c) => {
          const half = c.length >> 1
          code.textContent = `${c.slice(0, half)} ${c.slice(half)}`
        })
    }
    refresh()
    timers.set(el, setInterval(refresh, 1000))
    const copy = copyButton(this.label, () => totpCode(this.totp, Date.now()).then(this.onCopy))
    el.append(code, left, copy)
    return el
  }
  destroy(dom: HTMLElement): void {
    clearInterval(timers.get(dom))
  }
  ignoreEvent(): boolean {
    return true
  }
}

type SecretActions = {
  onCopy: (value: string) => Promise<void>
  onQr: (value: string) => void
}

function build(view: EditorView, { onCopy, onQr }: SecretActions): DecorationSet {
  const { state } = view
  const cursorLines = new Set(state.selection.ranges.map((r) => state.doc.lineAt(r.head).number))
  const hovered = state.field(hoverLine)
  const label = i18n.t('editor.copyValue')
  const codeLabel = i18n.t('editor.copyCode')
  const qrLabel = i18n.t('editor.showQr')
  const builder = new RangeSetBuilder<Decoration>()
  for (const s of state.field(secrets)) {
    const line = state.doc.line(s.line + 1)
    const revealed = cursorLines.has(line.number) || hovered === line.number
    if (!revealed)
      builder.add(line.from + s.from, line.from + s.to, Decoration.replace({ widget: new Dots() }))
    builder.add(
      line.to,
      line.to,
      Decoration.widget({ widget: new CopyButton(s.value, label, onCopy), side: 1 })
    )
    builder.add(
      line.to,
      line.to,
      Decoration.widget({ widget: new QrButton(s.value, qrLabel, onQr), side: 1 })
    )
    const totp = parseTotp(line.text.slice(0, s.from).replace(/[:\s]+$/, ''), s.value)
    if (totp) {
      const widget = new TotpCode(s.value, totp, revealed, codeLabel, onCopy)
      builder.add(line.to, line.to, Decoration.widget({ widget, side: 2 }))
    }
  }
  return builder.finish()
}

/** Masks values in #доступи blocks; the line under the cursor or the mouse shows them. */
export function secretMask(actions: SecretActions): Extension {
  const plugin = ViewPlugin.fromClass(
    class {
      decorations: DecorationSet
      constructor(view: EditorView) {
        this.decorations = build(view, actions)
      }
      update(u: ViewUpdate): void {
        const hoverChanged = u.startState.field(hoverLine) !== u.state.field(hoverLine)
        const relabel = u.transactions.some((t) => t.effects.some((e) => e.is(languageChanged)))
        if (u.docChanged || u.selectionSet || hoverChanged || relabel)
          this.decorations = build(u.view, actions)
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
