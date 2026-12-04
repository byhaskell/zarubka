import { useState } from 'react'
import { inlineAttachments, pickAttachments } from '../../../shared/attachments'
import { bundleMarkdown, projectBundle } from '../../../shared/projects'
import { stripTagBlocks, tagCounts } from '../../../shared/tags'
import { SECRET_TAG, SECRET_TAG_EN } from '../../../shared/secrets'
import type { Project, ProjectText, VaultData } from '../../../shared/types'
import { NewPassword } from '../screens/NewPassword'
import { tagStyle } from '../view'
import { failure } from '../failure'
import { Modal } from './Modal'
import { useTranslation } from 'react-i18next'

type Props = {
  data: VaultData
  /** Omitted: backup of all projects. */
  project?: Project
  onClose: () => void
}

const DEFAULT_EXCLUDED = [SECRET_TAG, SECRET_TAG_EN]

export function ExportDialog({ data, project, onClose }: Props): React.JSX.Element {
  const { t, i18n } = useTranslation()
  const [format, setFormat] = useState<'md' | 'zrbx'>(project ? 'md' : 'zrbx')
  const [excluded, setExcluded] = useState<string[]>(DEFAULT_EXCLUDED)
  const [password, setPassword] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const bundle = project ? projectBundle(data.projects, project.id) : []
  const secretTag = i18n.language === 'en' ? SECRET_TAG_EN : SECRET_TAG
  const projectTags = [
    secretTag,
    ...tagCounts(bundle, data.tags)
      .filter((t) => t.count > 0 && t.tag !== secretTag)
      .map((t) => t.tag)
  ]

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
    const images = data.attachments ?? {}
    if (project && format === 'md')
      return window.zarubka.exportMarkdown(
        project.name,
        inlineAttachments(bundleMarkdown(bundle, excluded), images)
      )
    // the save button stays disabled until the file password is valid
    const filePassword = password as string
    const exported: ProjectText[] = (project ? bundle : data.projects).map(
      ({ id, parentId, name, content }) => ({
        id,
        parentId,
        name,
        content: project ? stripTagBlocks(content, excluded) : content
      })
    )
    const name = project ? project.name : `zarubka-backup-${new Date().toISOString().slice(0, 10)}`
    const picked = pickAttachments(
      images,
      exported.map((p) => p.content)
    )
    return window.zarubka.exportEncrypted(name, exported, picked, filePassword)
  }

  const needsPassword = format === 'zrbx'

  return (
    <Modal
      title={project ? t('export.title', { name: project.name }) : t('export.backupTitle')}
      onClose={onClose}
    >
      {project ? (
        <>
          <fieldset className="stack">
            <legend>{t('export.format')}</legend>
            <label className="check">
              <input type="radio" checked={format === 'md'} onChange={() => setFormat('md')} />
              {t('export.markdown')}
            </label>
            <label className="check">
              <input type="radio" checked={format === 'zrbx'} onChange={() => setFormat('zrbx')} />
              {t('export.encrypted')}
            </label>
          </fieldset>
          <fieldset className="stack">
            <legend>{t('export.exclude')}</legend>
            {projectTags.map((tag) => (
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
        <p className="hint">{t('export.backupHint')}</p>
      )}
      {needsPassword && <NewPassword label={t('export.password')} onChange={setPassword} />}
      {error && <p className="error">{error}</p>}
      <div className="row end">
        <button type="button" onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button
          type="button"
          className="primary"
          disabled={busy || (needsPassword && !password)}
          onClick={run}
        >
          {busy ? t('export.saving') : t('export.save')}
        </button>
      </div>
    </Modal>
  )
}
