import { useState } from 'react'
import { taskState } from '../../../shared/tags'
import type { LineRef } from '../../../shared/types'
import { useTranslation } from 'react-i18next'

type Props = {
  title: string
  refs: LineRef[]
  empty: string
  onOpen: (ref: LineRef) => void
  onToggleTask?: (ref: LineRef) => void
  /** Shows a filter field; returns the refs that match the typed text. */
  filter?: (refs: LineRef[], query: string) => LineRef[]
  /** Shown after where a result is, like the due label of a task. */
  aside?: (ref: LineRef) => React.ReactNode
  /** Marks this text (any case) in the results. */
  highlight?: string
  children?: React.ReactNode
}

function marked(text: string, query: string | undefined): React.ReactNode {
  const needle = query?.trim().toLowerCase()
  if (!needle) return text
  const lower = text.toLowerCase()
  const parts: React.ReactNode[] = []
  let at = 0
  for (let i = lower.indexOf(needle); i !== -1; i = lower.indexOf(needle, at)) {
    parts.push(text.slice(at, i), <mark key={i}>{text.slice(i, i + needle.length)}</mark>)
    at = i + needle.length
  }
  parts.push(text.slice(at))
  return parts
}

export function ResultsList(props: Props): React.JSX.Element {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const refs = props.filter ? props.filter(props.refs, query) : props.refs
  return (
    <section className="results">
      <header className="pane-header">
        <h1>{props.title}</h1>
        {props.filter && (
          <input
            type="search"
            className="results-filter"
            placeholder={t('results.filter')}
            aria-label={t('results.filter')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        )}
        {props.children}
      </header>
      {refs.length === 0 ? (
        <p className="hint results-empty">
          {props.refs.length === 0 ? props.empty : t('workspace.nothingFound')}
        </p>
      ) : (
        <ul>
          {refs.map((ref) => (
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
                  {props.aside?.(ref)}
                </span>
                <span className="result-text">{marked(ref.text, props.highlight)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
