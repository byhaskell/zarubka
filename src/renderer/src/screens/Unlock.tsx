import { useEffect, useRef, useState } from 'react'
import type { VaultData } from '../../../shared/types'
import { failure } from '../failure'
import { AuthFrame } from './AuthFrame'
import { focusOnMount } from '../focusOnMount'

type Props = {
  /** Locked by a screen lock or sleep: Touch ID waits until the Mac is unlocked. */
  waitForSystemUnlock: boolean
  /** Bumped by main each time the Mac is unlocked or wakes up. */
  systemUnlocks: number
  /** Set when biometric unlock is enabled on this machine. */
  biometric: string | null
  onUnlocked: (data: VaultData) => void
  onForgot: () => void
}

export function Unlock({
  biometric,
  waitForSystemUnlock,
  systemUnlocks,
  onUnlocked,
  onForgot
}: Props): React.JSX.Element {
  const [unlocksAtMount] = useState(systemUnlocks)
  const [password, setPassword] = useState('')
  const [wrong, setWrong] = useState(false)
  const [stale, setStale] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const prompted = useRef(false)

  const submit = async (): Promise<void> => {
    setBusy(true)
    setError('')
    try {
      const data = await window.zarubka.unlockWithPassword(password)
      if (!data) return setWrong(true)
      if (stale && confirm(`Увімкнути ${biometric} знову?`)) await window.zarubka.setBiometric(true)
      onUnlocked(data)
    } catch (err) {
      setError(failure(err))
    } finally {
      setBusy(false)
    }
  }

  const tryBiometric = async (): Promise<void> => {
    try {
      const result = await window.zarubka.unlockWithBiometric()
      if (result === 'stale') setStale(true)
      else if (result !== 'cancelled') onUnlocked(result)
    } catch (err) {
      setError(failure(err))
    }
  }

  // one automatic prompt per lock screen; a hidden window gets it when the user comes back
  useEffect(() => {
    if (!biometric || prompted.current) return
    const prompt = (): void => {
      if (prompted.current) return
      prompted.current = true
      tryBiometric()
    }
    const behindSystemLock = waitForSystemUnlock && systemUnlocks === unlocksAtMount
    if (document.hasFocus() && !behindSystemLock) prompt()
    else window.addEventListener('focus', prompt, { once: true })
    return () => window.removeEventListener('focus', prompt)
  })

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
          ref={focusOnMount}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value)
            setWrong(false)
          }}
        />
        {wrong && <p className="error">Невірний пароль</p>}
        {error && <p className="error">{error}</p>}
        {stale && (
          <p className="error">
            {biometric} більше не відкриває сховище. Увійдіть паролем, і його можна буде увімкнути
            знову.
          </p>
        )}
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <button type="button" className="link" onClick={onForgot}>
            Забув пароль
          </button>
          {biometric && !stale && (
            <button type="button" onClick={tryBiometric}>
              {biometric}
            </button>
          )}
          <button className="primary" type="submit" disabled={!password || busy}>
            {busy ? 'Відкриваю…' : 'Відкрити'}
          </button>
        </div>
      </form>
    </AuthFrame>
  )
}
