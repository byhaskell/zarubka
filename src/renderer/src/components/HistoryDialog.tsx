import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { changedLines } from '../../../shared/history'
import { LOCALE, type Language } from '../../../shared/i18n'
import { MASK, secretRanges } from '../../../shared/secrets'
import type { Project, Snapshot } from '../../../shared/types'
import { Modal } from './Modal'

type Props = {
  project: Project
  snapshots: Snapshot[]
  onRestore: (content: string) => void
  onClose: () => void
}

/** Lines of a version as the editor shows them: #доступи values hidden. */
function numbered(lines: string[]): { n: number; text: string }[] {
  return lines.map((text, n) => ({ n, text }))
}

function visibleLines(content: string): string[] {
  const lines = content.split('\n')
  for (const r of secretRanges(content))
    lines[r.line] = lines[r.line].slice(0, r.from) + MASK + lines[r.line].slice(r.to)
  return lines
}

export function HistoryDialog({
  project,
  snapshots,
  onRestore,
  onClose
}: Props): React.JSX.Element {
  const { t, i18n } = useTranslation()
  const newestFirst = snapshots.toReversed()
  const [picked, setPicked] = useState(0)
  const title = t('history.title', { name: project.name })
  const when = (at: string): string =>
    new Date(at).toLocaleString(LOCALE[i18n.language as Language], {
      dateStyle: 'medium',
      timeStyle: 'short'
    })

  if (newestFirst.length === 0)
    return (
      <Modal title={title} onClose={onClose}>
        <p className="hint">{t('history.empty')}</p>
      </Modal>
    )

  const version = newestFirst[picked].content
  const changed = changedLines(version.split('\n'), project.content.split('\n'))
  return (
    <Modal title={title} onClose={onClose}>
      <div className="history">
        <ul className="history-list">
          {newestFirst.map((s, i) => (
            <li key={s.at}>
              <button
                type="button"
                className="history-item"
                aria-pressed={i === picked}
                onClick={() => setPicked(i)}
              >
                {when(s.at)}
              </button>
            </li>
          ))}
        </ul>
        <div className="history-version">
          <p className="hint">{t('history.legend')}</p>
          <div className="history-text">
            {numbered(visibleLines(version)).map(({ n, text }) => (
              <div key={n} className={changed.has(n) ? 'history-line changed' : 'history-line'}>
                {text}
              </div>
            ))}
          </div>
          <div className="row end">
            <button type="button" className="primary" onClick={() => onRestore(version)}>
              {t('history.restore')}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
