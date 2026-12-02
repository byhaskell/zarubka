import type { TrashEntry } from '../../../shared/types'

type Props = {
  trash: TrashEntry[]
  onRestore: (id: string) => void
  onDeleteForever: (id: string) => void
}

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })

export function Trash({ trash, onRestore, onDeleteForever }: Props): React.JSX.Element {
  // subprojects travel with their parent, so only bundle roots get a row
  const roots = trash.filter((e) => !trash.some((t) => t.project.id === e.project.parentId))

  return (
    <section className="results">
      <header className="pane-header">
        <h1>Кошик</h1>
      </header>
      {roots.length === 0 ? (
        <p className="hint results-empty">Кошик порожній.</p>
      ) : (
        <ul>
          {roots.map(({ project, deletedAt }) => {
            const children = trash.filter((t) => t.project.parentId === project.id).length
            return (
              <li key={project.id} className="trash-row">
                <div className="result">
                  <span className="result-text">{project.name}</span>
                  <span className="result-where">
                    Видалено {formatDate(deletedAt)}
                    {children ? `, разом із субпроєктами: ${children}` : ''}. Зникне через 30 днів
                    після видалення.
                  </span>
                </div>
                <button type="button" onClick={() => onRestore(project.id)}>
                  Відновити
                </button>
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    if (confirm(`Видалити «${project.name}» назавжди? Відновити вже не вийде.`))
                      onDeleteForever(project.id)
                  }}
                >
                  Видалити назавжди
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
