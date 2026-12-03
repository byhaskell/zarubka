import { useState } from 'react'
import type { VaultData } from '../../../shared/types'
import { failure } from '../failure'
import { AuthFrame } from './AuthFrame'
import { NewPassword } from './NewPassword'
import { focusOnMount } from '../focusOnMount'

export function Recover({
  onRecovered,
  onBack
}: {
  onRecovered: (data: VaultData, recoveryKey: string) => void
  onBack: () => void
}): React.JSX.Element {
  const [key, setKey] = useState('')
  const [password, setPassword] = useState<string | null>(null)
  const [wrong, setWrong] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (): Promise<void> => {
    setBusy(true)
    setError('')
    try {
      // the submit button stays disabled until the new password is valid
      const result = await window.zarubka.recover(key, password as string)
      if (result) onRecovered(result.data, result.recoveryKey)
      else setWrong(true)
    } catch (err) {
      setError(failure(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame>
      <h2>Відновлення доступу</h2>
      <form
        className="auth-card"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <input
          type="text"
          placeholder="Ключ відновлення"
          ref={focusOnMount}
          spellCheck={false}
          value={key}
          onChange={(e) => {
            setKey(e.target.value)
            setWrong(false)
          }}
        />
        {wrong && <p className="error">Ключ відновлення не підходить</p>}
        {error && <p className="error">{error}</p>}
        <NewPassword label="Новий майстер-пароль" onChange={setPassword} />
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <button type="button" className="link" onClick={onBack}>
            Назад до входу
          </button>
          <button className="primary" type="submit" disabled={!key || !password || busy}>
            {busy ? 'Відновлюю…' : 'Задати новий пароль'}
          </button>
        </div>
      </form>
    </AuthFrame>
  )
}
