import { useState } from 'react'
import type { VaultData } from '../../../shared/types'
import { AuthFrame } from './AuthFrame'
import { NewPassword } from './NewPassword'

export function Setup({
  onDone
}: {
  onDone: (data: VaultData, recoveryKey: string) => void
}): React.JSX.Element {
  const [password, setPassword] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (): Promise<void> => {
    if (!password) return
    setBusy(true)
    const { data, recoveryKey } = await window.zarubka.setup(password)
    onDone(data, recoveryKey)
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
        <div className="row end">
          <button className="primary" type="submit" disabled={!password || busy}>
            {busy ? 'Створюю сховище…' : 'Створити сховище'}
          </button>
        </div>
      </form>
    </AuthFrame>
  )
}
