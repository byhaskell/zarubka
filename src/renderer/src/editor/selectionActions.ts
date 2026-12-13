import { startCompletion } from '@codemirror/autocomplete'
import type { Line } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import { addTaskMarker, removeTaskMarker, taskState } from '../../../shared/tags'

const HEADING = /^#{1,6} /

function selectedLines(v: EditorView): Line[] {
  const { doc, selection } = v.state
  const first = doc.lineAt(selection.main.from).number
  const last = doc.lineAt(selection.main.to).number
  return Array.from({ length: last - first + 1 }, (_, i) => doc.line(first + i))
}

function editLines(v: EditorView, lines: Line[], fn: (text: string) => string): void {
  v.dispatch({ changes: lines.map((l) => ({ from: l.from, to: l.to, insert: fn(l.text) })) })
}

/** The first line of the selection, 0-based. */
export const firstSelectedLine = (v: EditorView): number => selectedLines(v)[0].number - 1

export const isOneLine = (v: EditorView): boolean => selectedLines(v).length === 1

export function toggleTasks(v: EditorView): void {
  const lines = selectedLines(v)
  const allTasks = lines.every((l) => taskState(l.text))
  editLines(v, lines, allTasks ? removeTaskMarker : addTaskMarker)
}

export function toggleHeadings(v: EditorView): void {
  const lines = selectedLines(v)
  const allHeadings = lines.every((l) => HEADING.test(l.text))
  editLines(v, lines, (text) => (allHeadings ? text.replace(HEADING, '') : `## ${text}`))
}

export function addDate(v: EditorView, iso: string): void {
  const [line] = selectedLines(v)
  const space = line.text === '' || line.text.endsWith(' ') ? '' : ' '
  v.dispatch({ changes: { from: line.to, insert: `${space}@${iso}` } })
}

/** Makes the selected lines a block of their own under a line with the secrets tag. */
export function makeSecret(v: EditorView, tag: string): void {
  const lines = selectedLines(v)
  const first = lines[0]
  const last = lines[lines.length - 1]
  const { doc } = v.state
  // a block runs to the next empty line, so empty lines keep the neighbours out of it
  const before = first.number > 1 && doc.line(first.number - 1).text.trim() !== '' ? '\n' : ''
  const after = last.number < doc.lines && doc.line(last.number + 1).text.trim() !== '' ? '\n' : ''
  v.dispatch({
    changes: [
      { from: first.from, insert: `${before}#${tag}\n` },
      { from: last.to, insert: after }
    ]
  })
}

/** Wraps the selection in [[ ]]; for a name no project has, the name suggestions open. */
export function wrapLink(v: EditorView, exists: (name: string) => boolean): void {
  const { from, to } = v.state.selection.main
  const name = v.state.sliceDoc(from, to)
  v.dispatch({
    changes: { from, to, insert: `[[${name}]]` },
    selection: { anchor: from + 2 + name.length }
  })
  if (!exists(name.trim())) startCompletion(v)
}
