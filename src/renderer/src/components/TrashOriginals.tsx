import { useState } from 'react'
import { focusOnMount } from '../focusOnMount'

type Props = {
  count: number
  /** Persists the imported projects before the originals go to the trash. */
  flush: () => Promise<void>
  onDone: () => void
}

export function TrashOriginals({ count, flush, onDone }: Props): React.JSX.Element {
  const [error, setError] = useState('')

  return (
    <div className="stack">
      <p>Імпортовано файлів: {count}. Перемістити оригінали в кошик?</p>
      <p className="hint">Їх можна буде повернути з кошика.</p>
      {error && <p className="error">{error}</p>}
      <div className="row end">
        <button
          type="button"
          onClick={async () => {
            try {
              await flush()
              await window.zarubka.trashImportedFiles()
              onDone()
            } catch (err) {
              setError(`Не вдалося: ${(err as Error).message}`)
            }
          }}
        >
          Перемістити в кошик
        </button>
        <button type="button" className="primary" ref={focusOnMount} onClick={onDone}>
          Залишити файли
        </button>
      </div>
    </div>
  )
}
