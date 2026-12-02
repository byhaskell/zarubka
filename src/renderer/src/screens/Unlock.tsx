import { useState } from 'react'
import type { VaultData } from '../../../shared/types'
import { AuthFrame } from './AuthFrame'

export function Unlock({
  onUnlocked,
  onForgot
}: {
  onUnlocked: (data: VaultData) => void
  onForgot: () => void
}): React.JSX.Element {
  const [password, setPassword] = useState('')
  const [wrong, setWrong] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async (): Promise<void> => {
    setBusy(true)
    const data = await window.zarubka.unlockWithPassword(password)
    setBusy(false)
    if (data) onUnlocked(data)
    else setWrong(true)
  }

  return (
    <AuthFrame>
      <form
        className="auth-card"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <input
          type="password"
          placeholder="Майстер-пароль"
          autoFocus
          value={password}
          onChange={(e) => {
            setPassword(e.target.value)
            setWrong(false)
          }}
        />
        {wrong && <p className="error">Невірний пароль</p>}
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <button type="button" className="link" onClick={onForgot}>
            Забув пароль
          </button>
          <button className="primary" type="submit" disabled={!password || busy}>
            {busy ? 'Відкриваю…' : 'Відкрити'}
          </button>
        </div>
      </form>
    </AuthFrame>
  )
}
