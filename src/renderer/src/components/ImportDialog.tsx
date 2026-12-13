import { useState } from 'react'
import type { Attachments, ProjectText, VaultData } from '../../../shared/types'
import { withImported } from '../../../shared/projects'
import { importTextFilesInto } from '../importProjects'
import { Modal } from './Modal'
import { TrashOriginals } from './TrashOriginals'
import { focusOnMount } from '../focusOnMount'
import { failure } from '../failure'
import { useTranslation } from 'react-i18next'

type Props = {
  update: (fn: (data: VaultData) => VaultData) => void
  flush: () => Promise<void>
  onClose: () => void
}

export function ImportDialog({ update, flush, onClose }: Props): React.JSX.Element {
  const { t } = useTranslation()
  const [file, setFile] = useState<string | null>(null)
  const [imported, setImported] = useState(0)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async (importFrom: () => Promise<void>): Promise<void> => {
    setError('')
    try {
      await importFrom()
    } catch (err) {
      setError(failure(err))
    }
  }

  const importEncrypted = async (): Promise<void> => {
    setBusy(true)
    setError('')
    let result: { projects: ProjectText[]; attachments: Attachments } | null
    try {
      result = await window.zarubka.importEncrypted(password)
    } catch {
      setBusy(false)
      setError(t('import.damaged'))
      return
    }
    setBusy(false)
    if (!result) return setError(t('auth.wrongPassword'))
    const { projects, attachments } = result
    update((d) => withImported(d, projects, attachments, t('import.suffix')))
    onClose()
  }

  return (
    <Modal title={t('import.title')} onClose={onClose}>
      {imported > 0 ? (
        <TrashOriginals count={imported} flush={flush} onDone={onClose} />
      ) : file === null ? (
        <>
          <p className="hint">{t('welcome.importHint')}</p>
          <div className="row">
            <button
              type="button"
              className="primary"
              onClick={() => run(async () => setImported(await importTextFilesInto(update)))}
            >
              {t('import.textFiles')}
            </button>
            <button
              type="button"
              onClick={() =>
                run(async () =>
                  setImported(await importTextFilesInto(update, window.zarubka.importPasswordCsv))
                )
              }
            >
              {t('import.passwordCsv')}
            </button>
            <button
              type="button"
              onClick={() =>
                run(async () => {
                  if (await importTextFilesInto(update, window.zarubka.importNotesFolder)) onClose()
                })
              }
            >
              {t('import.folder')}
            </button>
            <button
              type="button"
              onClick={async () => {
                const name = await window.zarubka.pickEncryptedFile()
                if (name) setFile(name)
              }}
            >
              {t('import.encrypted')}
            </button>
          </div>
          {error && <p className="error">{error}</p>}
        </>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            importEncrypted()
          }}
        >
          <p className="hint">{file}</p>
          <input
            type="password"
            placeholder={t('import.password')}
            ref={focusOnMount}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setError('')
            }}
          />
          {error && <p className="error">{error}</p>}
          <div className="row end">
            <button type="button" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button className="primary" type="submit" disabled={!password || busy}>
              {busy ? t('import.opening') : t('import.submit')}
            </button>
          </div>
        </form>
      )}
      <p className="hint">{t('import.hint')}</p>
    </Modal>
  )
}
