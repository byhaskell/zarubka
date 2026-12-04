import { EditorView } from '@codemirror/view'
import { fireEvent } from '@testing-library/react'

export function editorView(): EditorView {
  const dom = document.querySelector('.cm-editor')
  const view = dom && EditorView.findFromDOM(dom as HTMLElement)
  if (!view) throw new Error('no editor')
  return view
}

export /** jsdom has no layout: give the gutter element the line's estimated position before clicking. */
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
