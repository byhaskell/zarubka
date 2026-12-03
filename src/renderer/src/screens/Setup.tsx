import { useState } from 'react'
import type { VaultData } from '../../../shared/types'
import { failure } from '../failure'
import { AuthFrame } from './AuthFrame'
import { NewPassword } from './NewPassword'

export function Setup({
  onDone
}: {
  onDone: (data: VaultData, recoveryKey: string) => void
}): React.JSX.Element {
  const [password, setPassword] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (): Promise<void> => {
    setBusy(true)
    setError('')
    try {
      // the submit button stays disabled until the new password is valid
      const { data, recoveryKey } = await window.zarubka.setup(password as string)
      onDone(data, recoveryKey)
    } catch (err) {
      setError(failure(err))
      setBusy(false)
    }
  }

  return (
    <AuthFrame>
      <h2>Створіть майстер-пароль</h2>
      <p className="hint">
        Ним відкриваються всі нотатки. Без нього вміст файлу прочитати не вийде.
      </p>
      <form
        className="auth-card"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <NewPassword label="Майстер-пароль" onChange={setPassword} />
        {error && <p className="error">{error}</p>}
        <div className="row end">
          <button className="primary" type="submit" disabled={!password || busy}>
            {busy ? 'Створюю сховище…' : 'Створити сховище'}
          </button>
        </div>
      </form>
    </AuthFrame>
  )
}
