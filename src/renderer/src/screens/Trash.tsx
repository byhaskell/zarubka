import { useState } from 'react'
import type { TrashEntry } from '../../../shared/types'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useTranslation } from 'react-i18next'
import { LOCALE, type Language } from '../../../shared/i18n'
import i18n from '../i18n'

type Props = {
  trash: TrashEntry[]
  onRestore: (id: string) => void
  onDeleteForever: (id: string) => void
}

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(LOCALE[i18n.language as Language], {
    day: 'numeric',
    month: 'long'
  })

export function Trash({ trash, onRestore, onDeleteForever }: Props): React.JSX.Element {
  const { t } = useTranslation()
  // subprojects travel with their parent, so only bundle roots get a row
  const roots = trash.filter((e) => !trash.some((t) => t.project.id === e.project.parentId))
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null)

  return (
    <section className="results">
      <header className="pane-header">
        <h1>{t('trash.title')}</h1>
      </header>
      {roots.length === 0 ? (
        <p className="hint results-empty">{t('trash.empty')}</p>
      ) : (
        <ul>
          {roots.map(({ project, deletedAt }) => {
            const children = trash.filter((t) => t.project.parentId === project.id).length
            return (
              <li key={project.id} className="trash-row">
                <div className="result">
                  <span className="result-text">{project.name}</span>
                  <span className="result-where">
                    {t('trash.deleted', { date: formatDate(deletedAt) })}
                    {children ? t('trash.withChildren', { n: children }) : ''}
                    {t('trash.expires')}
                  </span>
                </div>
                <button type="button" onClick={() => onRestore(project.id)}>
                  {t('trash.restore')}
                </button>
                <button type="button" className="link" onClick={() => setDeleting(project)}>
                  {t('trash.deleteForever')}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {deleting && (
        <ConfirmDialog
          question={t('trash.confirmDelete', { name: deleting.name })}
          confirmLabel={t('trash.deleteForever')}
          onConfirm={() => {
            setDeleting(null)
            onDeleteForever(deleting.id)
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
    </section>
  )
}
