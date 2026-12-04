import { useState } from 'react'
import type { Attachments, ProjectText, VaultData } from '../../../shared/types'
import { withImported } from '../../../shared/projects'
import { importTextFilesInto } from '../importProjects'
import { Modal } from './Modal'
import { TrashOriginals } from './TrashOriginals'
import { focusOnMount } from '../focusOnMount'
import { failure } from '../failure'

type Props = {
  update: (fn: (data: VaultData) => VaultData) => void
  flush: () => Promise<void>
  onClose: () => void
}

export function ImportDialog({ update, flush, onClose }: Props): React.JSX.Element {
  const [file, setFile] = useState<string | null>(null)
  const [imported, setImported] = useState(0)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const importEncrypted = async (): Promise<void> => {
    setBusy(true)
    setError('')
    let result: { projects: ProjectText[]; attachments: Attachments } | null
    try {
      result = await window.zarubka.importEncrypted(password)
    } catch {
      setBusy(false)
      setError('Файл пошкоджено або це не експорт Zarubka')
      return
    }
    setBusy(false)
    if (!result) return setError('Невірний пароль')
    const { projects, attachments } = result
    update((d) => withImported(d, projects, attachments))
    onClose()
  }

  return (
    <Modal title="Імпорт" onClose={onClose}>
      {imported > 0 ? (
        <TrashOriginals count={imported} flush={flush} onDone={onClose} />
      ) : file === null ? (
        <>
          <p className="hint">Кожен md або txt файл стане окремим проєктом.</p>
          <div className="row">
            <button
              type="button"
              className="primary"
              onClick={async () => {
                setError('')
                try {
                  setImported(await importTextFilesInto(update))
                } catch (err) {
                  setError(failure(err))
                }
              }}
            >
              Файли md/txt…
            </button>
            <button
              type="button"
              onClick={async () => {
                const name = await window.zarubka.pickEncryptedFile()
                if (name) setFile(name)
              }}
            >
              Зашифрований файл (.zrbx)…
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
            placeholder="Пароль цього файлу"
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
              Скасувати
            </button>
            <button className="primary" type="submit" disabled={!password || busy}>
              {busy ? 'Відкриваю…' : 'Імпортувати'}
            </button>
          </div>
        </form>
      )}
      <p className="hint">Проєкти додаються до наявних. Якщо назва вже є, додається «(імпорт)».</p>
    </Modal>
  )
}
