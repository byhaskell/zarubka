import { useState } from 'react'
import { failure } from '../failure'
import { focusOnMount } from '../focusOnMount'
import { useTranslation } from 'react-i18next'

type Props = {
  count: number
  /** Persists the imported projects before the originals go to the trash. */
  flush: () => Promise<void>
  onDone: () => void
}

export function TrashOriginals({ count, flush, onDone }: Props): React.JSX.Element {
  const { t } = useTranslation()
  const [error, setError] = useState<unknown>(null)

  return (
    <div className="stack">
      <p>{t('trashOriginals.question', { n: count })}</p>
      <p className="hint">{t('trashOriginals.hint')}</p>
      {error != null && <p className="error">{failure(error)}</p>}
      <div className="row end">
        <button
          type="button"
          onClick={async () => {
            try {
              await flush()
              await window.zarubka.trashImportedFiles()
              onDone()
            } catch (err) {
              setError(err)
            }
          }}
        >
          {t('trashOriginals.move')}
        </button>
        <button type="button" className="primary" ref={focusOnMount} onClick={onDone}>
          {t('trashOriginals.keep')}
        </button>
      </div>
    </div>
  )
}
