import { taskState } from '../../../shared/tags'
import type { LineRef } from '../../../shared/types'

type Props = {
  title: string
  refs: LineRef[]
  empty: string
  onOpen: (ref: LineRef) => void
  onToggleTask?: (ref: LineRef) => void
  children?: React.ReactNode
}

export function ResultsList(props: Props): React.JSX.Element {
  return (
    <section className="results">
      <header className="pane-header">
        <h1>{props.title}</h1>
        {props.children}
      </header>
      {props.refs.length === 0 ? (
        <p className="hint results-empty">{props.empty}</p>
      ) : (
        <ul>
          {props.refs.map((ref) => (
            <li key={`${ref.projectId}:${ref.line}`}>
              {props.onToggleTask && (
                <input
                  type="checkbox"
                  aria-label="Виконано"
                  checked={taskState(ref.text) === 'done'}
                  onChange={() => props.onToggleTask?.(ref)}
                />
              )}
              <button type="button" className="result" onClick={() => props.onOpen(ref)}>
                <span className="result-where">
                  {ref.projectName}, рядок {ref.line + 1}
                  {ref.blockLines && ref.blockLines > 1 ? `, ще ${ref.blockLines - 1} нижче` : ''}
                </span>
                <span className="result-text">{ref.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
