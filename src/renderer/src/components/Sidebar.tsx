import { useDeferredValue, useMemo, useState } from 'react'
import { openTaskCount, tagCounts } from '../../../shared/tags'
import type { VaultData } from '../../../shared/types'
import { tagStyle, type View } from '../view'

type Props = {
  data: VaultData
  view: View
  onView: (view: View) => void
  onCreate: () => void
  onRename: (id: string, name: string) => void
  onDelete: (id: string) => void
  onImport: () => void
  onLock: () => void
}

export function Sidebar(props: Props): React.JSX.Element {
  const { data, view, onView } = props
  const [query, setQuery] = useState('')
  // counting scans every project; let typing win and recount when the editor is idle
  const projects = useDeferredValue(data.projects)
  const openTasks = useMemo(() => openTaskCount(projects), [projects])
  const counts = useMemo(() => tagCounts(projects, data.tags), [projects, data.tags])
  const [renaming, setRenaming] = useState<string | null>(null)
  const isActive = (match: Partial<View> & { kind: View['kind'] }): boolean =>
    Object.entries(match).every(([k, v]) => (view as Record<string, unknown>)[k] === v)

  return (
    <nav className="sidebar">
      <input
        type="search"
        placeholder="Пошук у всіх проєктах"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          if (e.target.value.trim()) onView({ kind: 'search', query: e.target.value })
        }}
      />

      <div className="side-heading">
        <h2>Проєкти</h2>
        <button className="icon" title="Новий проєкт" onClick={props.onCreate}>
          +
        </button>
      </div>
      <ul className="side-list">
        {data.projects.map((p) =>
          renaming === p.id ? (
            <li key={p.id}>
              <input
                type="text"
                autoFocus
                defaultValue={p.name}
                onBlur={(e) => {
                  if (e.target.value.trim()) props.onRename(p.id, e.target.value.trim())
                  setRenaming(null)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur()
                  if (e.key === 'Escape') setRenaming(null)
                }}
              />
            </li>
          ) : (
            <li key={p.id} className={isActive({ kind: 'project', id: p.id }) ? 'active' : ''}>
              <button
                className="side-item"
                onClick={() => onView({ kind: 'project', id: p.id })}
                onDoubleClick={() => setRenaming(p.id)}
                title="Подвійний клік: перейменувати"
              >
                {p.name}
              </button>
              <button
                className="icon remove"
                title="Видалити проєкт"
                onClick={() => {
                  if (confirm(`Видалити проєкт «${p.name}»? Його текст зникне назавжди.`))
                    props.onDelete(p.id)
                }}
              >
                ×
              </button>
            </li>
          )
        )}
      </ul>
      {data.projects.length === 0 && (
        <p className="hint side-empty">Створіть перший проєкт або імпортуйте наявні файли.</p>
      )}

      <div className="side-heading">
        <h2>Теги</h2>
      </div>
      <ul className="side-list">
        <li className={view.kind === 'tasks' ? 'active' : ''}>
          <button className="side-item" onClick={() => onView({ kind: 'tasks', done: false })}>
            <span className="tag-icon">☐</span>Задачі
            <span className="count">{openTasks}</span>
          </button>
        </li>
        {counts.map(({ tag, count }) => {
          const style = tagStyle(data.tags, tag)
          return (
            <li key={tag} className={isActive({ kind: 'tag', tag }) ? 'active' : ''}>
              <button className="side-item" onClick={() => onView({ kind: 'tag', tag })}>
                <span className="tag-icon" style={{ color: style.color || undefined }}>
                  {style.icon}
                </span>
                {tag}
                <span className="count">{count}</span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="side-footer">
        <button onClick={props.onImport}>Імпорт…</button>
        <button
          className={view.kind === 'settings' ? 'active' : ''}
          onClick={() => onView({ kind: 'settings' })}
        >
          Налаштування
        </button>
        <button onClick={props.onLock}>Заблокувати</button>
      </div>
    </nav>
  )
}
