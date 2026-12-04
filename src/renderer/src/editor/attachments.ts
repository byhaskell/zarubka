import {
  type EditorState,
  type Extension,
  RangeSetBuilder,
  StateEffect,
  StateField
} from '@codemirror/state'
import { Decoration, type DecorationSet, EditorView, WidgetType } from '@codemirror/view'
import { attachmentIds } from '../../../shared/attachments'
import { isSecretTag } from '../../../shared/secrets'
import { tagBlocks } from '../../../shared/tags'
import type { Attachments } from '../../../shared/types'
import { hoverLine, languageChanged } from './secretMask'
import i18n from '../i18n'

export const setAttachments = StateEffect.define<Attachments>()

const attachments = StateField.define<Attachments>({
  create: () => ({}),
  update: (value, tr) => {
    for (const e of tr.effects) if (e.is(setAttachments)) return e.value
    return value
  }
})

class ImageWidget extends WidgetType {
  constructor(
    readonly src: string | null,
    readonly blurred: boolean,
    readonly missing: string,
    readonly onOpen: (src: string) => void
  ) {
    super()
  }
  eq(other: ImageWidget): boolean {
    return (
      other.src === this.src && other.blurred === this.blurred && other.missing === this.missing
    )
  }
  toDOM(view: EditorView): HTMLElement {
    const { src, onOpen } = this
    if (src === null) {
      const el = document.createElement('div')
      el.className = 'att-missing'
      el.textContent = this.missing
      return el
    }
    const el = document.createElement('img')
    el.className = this.blurred ? 'att-image blurred' : 'att-image'
    el.src = src
    el.alt = ''
    // a drag would drop the decrypted image into Finder or another app
    el.draggable = false
    // the editor measured the empty <img>; its line positions are off until it measures again
    el.addEventListener('load', () => view.requestMeasure())
    el.addEventListener('click', () => onOpen(src))
    return el
  }
}

/** 1-based numbers of lines inside #доступи blocks, headings included. */
function secretLines(content: string): Set<number> {
  const lines = new Set<number>()
  for (const b of tagBlocks(content))
    if (isSecretTag(b.tag)) for (let i = b.startLine; i <= b.endLine; i++) lines.add(i + 1)
  return lines
}

function build(state: EditorState, onOpen: (src: string) => void): DecorationSet {
  const all = state.field(attachments)
  const secret = secretLines(state.doc.toString())
  const cursorLines = new Set(state.selection.ranges.map((r) => state.doc.lineAt(r.head).number))
  const hovered = state.field(hoverLine)
  const missing = i18n.t('editor.imageMissing')
  const builder = new RangeSetBuilder<Decoration>()
  for (let n = 1; n <= state.doc.lines; n++) {
    const line = state.doc.line(n)
    const blurred = secret.has(n) && !cursorLines.has(n) && hovered !== n
    for (const id of attachmentIds(line.text)) {
      const src = id in all ? `data:image/webp;base64,${all[id]}` : null
      const widget = new ImageWidget(src, blurred, missing, onOpen)
      builder.add(line.to, line.to, Decoration.widget({ widget, block: true, side: 1 }))
    }
  }
  return builder.finish()
}

/** Shows referenced images under their lines; in #доступи blocks they stay blurred like values. */
export function attachmentImages(onOpen: (src: string) => void): Extension {
  // block widgets may only come from a state field, not a view plugin
  const images = StateField.define<DecorationSet>({
    create: (state) => build(state, onOpen),
    update: (value, tr) => {
      const changed =
        tr.docChanged ||
        tr.selection !== undefined ||
        tr.startState.field(hoverLine) !== tr.state.field(hoverLine) ||
        tr.effects.some((e) => e.is(setAttachments) || e.is(languageChanged))
      return changed ? build(tr.state, onOpen) : value
    },
    provide: (f) => EditorView.decorations.from(f)
  })
  return [attachments, images]
}
