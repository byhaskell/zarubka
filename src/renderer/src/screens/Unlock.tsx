import { useEffect, useRef, useState } from 'react'
import type { VaultData } from '../../../shared/types'
import { failure } from '../failure'
import { AuthFrame } from './AuthFrame'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { focusOnMount } from '../focusOnMount'
import { useTranslation } from 'react-i18next'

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
  const { t } = useTranslation()
  const [unlocksAtMount] = useState(systemUnlocks)
  const [password, setPassword] = useState('')
  const [wrong, setWrong] = useState(false)
  const [stale, setStale] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  // opened with the password while Touch ID is stale: asks to turn it on again first
  const [reEnable, setReEnable] = useState<VaultData | null>(null)
  const prompted = useRef(false)

  const submit = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const data = await window.zarubka.unlockWithPassword(password)
      if (!data) return setWrong(true)
      if (stale) setReEnable(data)
      else onUnlocked(data)
    } catch (err) {
      setError(err)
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
      setError(err)
    }
  }

  // one automatic prompt per lock screen; a hidden window gets it when the user comes back
  useEffect(() => {
    if (!biometric || prompted.current) return
    const prompt = (): void => {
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
          placeholder={t('auth.masterPassword')}
          ref={focusOnMount}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value)
            setWrong(false)
          }}
        />
        {wrong && <p className="error">{t('auth.wrongPassword')}</p>}
        {error != null && <p className="error">{failure(error)}</p>}
        {stale && (
          // only a Touch ID or Windows Hello attempt makes it stale
          <p className="error">{t('unlock.stale', { method: biometric as string })}</p>
        )}
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <button type="button" className="link" onClick={onForgot}>
            {t('unlock.forgot')}
          </button>
          {biometric && !stale && (
            <button type="button" onClick={tryBiometric}>
              {biometric}
            </button>
          )}
          <button className="primary" type="submit" disabled={!password || busy}>
            {busy ? t('unlock.opening') : t('unlock.open')}
          </button>
        </div>
      </form>
      {reEnable && (
        <ConfirmDialog
          question={t('unlock.enableAgain', { method: biometric as string })}
          confirmLabel={t('welcome.enable')}
          onConfirm={async () => {
            setReEnable(null)
            try {
              await window.zarubka.setBiometric(true)
              onUnlocked(reEnable)
            } catch (err) {
              setError(err)
            }
          }}
          onCancel={() => onUnlocked(reEnable)}
        />
      )}
    </AuthFrame>
  )
}
