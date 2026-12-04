import { taskState } from '../../../shared/tags'
import type { LineRef } from '../../../shared/types'
import { useTranslation } from 'react-i18next'

type Props = {
  title: string
  refs: LineRef[]
  empty: string
  onOpen: (ref: LineRef) => void
  onToggleTask?: (ref: LineRef) => void
  children?: React.ReactNode
}

export function ResultsList(props: Props): React.JSX.Element {
  const { t } = useTranslation()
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
                  aria-label={t('results.done')}
                  checked={taskState(ref.text) === 'done'}
                  onChange={() => props.onToggleTask?.(ref)}
                />
              )}
              <button type="button" className="result" onClick={() => props.onOpen(ref)}>
                <span className="result-where">
                  {t('results.where', { project: ref.projectName, line: ref.line + 1 })}
                  {ref.blockLines && ref.blockLines > 1
                    ? t('results.more', { n: ref.blockLines - 1 })
                    : ''}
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
