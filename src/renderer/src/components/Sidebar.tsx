import { useDeferredValue, useMemo, useState } from 'react'
import { childrenOf, isSubproject, orderedProjects } from '../../../shared/projects'
import { openTaskCount, tagCounts } from '../../../shared/tags'
import type { VaultData } from '../../../shared/types'
import { tagStyle, type View } from '../view'
import { ImportIcon, LockIcon, SettingsIcon } from './icons'

type Props = {
  data: VaultData
  view: View
  onView: (view: View) => void
  /** Creates a project (a subproject when `parentId` is given) and returns its id. */
  onCreate: (parentId?: string) => string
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
  const commitName = (id: string, value: string): void => {
    if (value.trim()) props.onRename(id, value.trim())
    setRenaming(null)
  }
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
        <button className="icon" title="Новий проєкт" onClick={() => setRenaming(props.onCreate())}>
          +
        </button>
      </div>
      <ul className="side-list">
        {orderedProjects(data.projects).map((p) => {
          const isChild = isSubproject(p, data.projects)
          if (renaming === p.id)
            return (
              <li key={p.id} className={isChild ? 'child' : ''}>
                <input
                  type="text"
                  autoFocus
                  aria-label="Назва проєкту"
                  defaultValue={p.name}
                  onFocus={(e) => e.target.select()}
                  onBlur={(e) => commitName(p.id, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitName(p.id, e.currentTarget.value)
                    if (e.key === 'Escape') setRenaming(null)
                  }}
                />
              </li>
            )
          const children = childrenOf(data.projects, p.id).length
          return (
            <li
              key={p.id}
              className={[
                isChild ? 'child' : '',
                isActive({ kind: 'project', id: p.id }) ? 'active' : ''
              ]
                .join(' ')
                .trim()}
            >
              <button
                className="side-item"
                onClick={() => onView({ kind: 'project', id: p.id })}
                onDoubleClick={() => setRenaming(p.id)}
                title="Подвійний клік: перейменувати"
              >
                {p.name}
              </button>
              {!isChild && (
                <button
                  className="icon add-sub"
                  title="Новий субпроєкт"
                  onClick={() => setRenaming(props.onCreate(p.id))}
                >
                  +
                </button>
              )}
              <button
                className="icon remove"
                title="Видалити проєкт"
                onClick={() => {
                  const extra = children ? ` разом із субпроєктами (${children})` : ''
                  if (confirm(`Видалити «${p.name}»${extra}? Текст зникне назавжди.`))
                    props.onDelete(p.id)
                }}
              >
                ×
              </button>
            </li>
          )
        })}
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
        <button className="tool" title="Імпорт" aria-label="Імпорт" onClick={props.onImport}>
          <ImportIcon />
        </button>
        <button
          className={`tool ${view.kind === 'settings' ? 'active' : ''}`}
          title="Налаштування"
          aria-label="Налаштування"
          onClick={() => onView({ kind: 'settings' })}
        >
          <SettingsIcon />
        </button>
        <button
          className="tool"
          title="Заблокувати"
          aria-label="Заблокувати"
          onClick={props.onLock}
        >
          <LockIcon />
        </button>
      </div>
    </nav>
  )
}
