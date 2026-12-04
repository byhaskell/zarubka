import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { type CaptureEntry, MAX_CAPTURE_CHARS } from '../../../shared/types'
import { applyLanguage } from '../i18n'

/** The quick capture window: a line, a project, Enter. It sees project names, never notes. */
export function Capture(): React.JSX.Element {
  const { t } = useTranslation()
  const [projects, setProjects] = useState<CaptureEntry[]>([])
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const textField = useRef<HTMLInputElement>(null)

  useEffect(() => {
    // the window is hidden between captures, not closed: every showing starts afresh
    const load = async (): Promise<void> => {
      const fresh = await window.capture.projects()
      await applyLanguage(fresh.language)
      setProjects(fresh.projects)
      setText('')
      setQuery('')
      setActive(0)
      textField.current?.focus()
    }
    load()
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
  }, [])

  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = projects.filter((p) => words.every((w) => p.label.toLowerCase().includes(w)))
  const current = Math.min(active, shown.length - 1)

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'Enter') {
      if (shown[current] && text.trim()) window.capture.save(shown[current].id, text)
    } else if (e.key === 'Escape') window.capture.close()
    else if (e.key === 'ArrowDown') setActive(Math.min(current + 1, shown.length - 1))
    else if (e.key === 'ArrowUp') setActive(Math.max(current - 1, 0))
    else return
    e.preventDefault()
  }

  return (
    <main className="capture">
      <input
        ref={textField}
        type="text"
        className="capture-text"
        aria-label={t('capture.text')}
        placeholder={t('capture.placeholder')}
        maxLength={MAX_CAPTURE_CHARS}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <input
        type="search"
        aria-label={t('capture.project')}
        placeholder={t('capture.project')}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
        }}
        onKeyDown={onKeyDown}
      />
      <ul className="switch-list">
        {shown.map((p, i) => (
          <li key={p.id}>
            <button
              type="button"
              className={i === current ? 'active' : ''}
              aria-current={i === current}
              onClick={() => {
                setActive(i)
                textField.current?.focus()
              }}
            >
              {p.label}
            </button>
          </li>
        ))}
        {shown.length === 0 && (
          <li className="hint">
            {projects.length === 0 ? t('capture.noProjects') : t('common.nothingFound')}
          </li>
        )}
      </ul>
      <p className="hint capture-hint">{t('capture.hint')}</p>
    </main>
  )
}
