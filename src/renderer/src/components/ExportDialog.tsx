import { useState } from 'react'
import { bundleMarkdown, projectBundle } from '../../../shared/projects'
import { stripTagBlocks, tagCounts } from '../../../shared/tags'
import type { Project, VaultData } from '../../../shared/types'
import { NewPassword } from '../screens/NewPassword'
import { tagStyle } from '../view'
import { failure } from '../failure'
import { Modal } from './Modal'

type Props = {
  data: VaultData
  /** Omitted: backup of all projects. */
  project?: Project
  onClose: () => void
}

const DEFAULT_EXCLUDED = ['доступи']

export function ExportDialog({ data, project, onClose }: Props): React.JSX.Element {
  const [format, setFormat] = useState<'md' | 'zrbx'>(project ? 'md' : 'zrbx')
  const [excluded, setExcluded] = useState<string[]>(DEFAULT_EXCLUDED)
  const [password, setPassword] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const bundle = project ? projectBundle(data.projects, project.id) : []
  const projectTags = tagCounts(bundle, data.tags).filter((t) => t.count > 0 || t.tag === 'доступи')

  const run = async (): Promise<void> => {
    setBusy(true)
    setError('')
    try {
      if (await save()) onClose()
    } catch (err) {
      setError(failure(err))
    } finally {
      setBusy(false)
    }
  }

  const save = async (): Promise<boolean> => {
    if (project && format === 'md')
      return window.zarubka.exportMarkdown(project.name, bundleMarkdown(bundle, excluded))
    // the save button stays disabled until the file password is valid
    const filePassword = password as string
    if (!project) {
      const date = new Date().toISOString().slice(0, 10)
      const all = data.projects.map(({ id, parentId, name, content }) => ({
        id,
        parentId,
        name,
        content
      }))
      return window.zarubka.exportEncrypted(`zarubka-backup-${date}`, all, {}, filePassword)
    }
    return window.zarubka.exportEncrypted(
      project.name,
      bundle.map(({ id, parentId, name, content }) => ({
        id,
        parentId,
        name,
        content: stripTagBlocks(content, excluded)
      })),
      {},
      filePassword
    )
  }

  const needsPassword = format === 'zrbx'

  return (
    <Modal title={project ? `Експорт «${project.name}»` : 'Бекап усіх проєктів'} onClose={onClose}>
      {project ? (
        <>
          <fieldset className="stack">
            <legend>Формат</legend>
            <label className="check">
              <input type="radio" checked={format === 'md'} onChange={() => setFormat('md')} />
              Markdown (.md): відкривається будь-де, без захисту
            </label>
            <label className="check">
              <input type="radio" checked={format === 'zrbx'} onChange={() => setFormat('zrbx')} />
              Зашифрований файл (.zrbx): відкривається лише в Zarubka з паролем
            </label>
          </fieldset>
          <fieldset className="stack">
            <legend>Не включати блоки з тегами</legend>
            {projectTags.map(({ tag }) => (
              <label key={tag} className="check">
                <input
                  type="checkbox"
                  checked={excluded.includes(tag)}
                  onChange={(e) =>
                    setExcluded((x) =>
                      e.target.checked ? [...x, tag] : x.filter((t) => t !== tag)
                    )
                  }
                />
                {tagStyle(data.tags, tag).icon} {tag}
              </label>
            ))}
          </fieldset>
        </>
      ) : (
        <p className="hint">
          Зашифрований файл з усіма проєктами без винятків. Відкривається в Zarubka через «Імпорт».
        </p>
      )}
      {needsPassword && <NewPassword label="Пароль для файлу" onChange={setPassword} />}
      {error && <p className="error">{error}</p>}
      <div className="row end">
        <button type="button" onClick={onClose}>
          Скасувати
        </button>
        <button
          type="button"
          className="primary"
          disabled={busy || (needsPassword && !password)}
          onClick={run}
        >
          {busy ? 'Зберігаю…' : 'Зберегти файл…'}
        </button>
      </div>
    </Modal>
  )
}
