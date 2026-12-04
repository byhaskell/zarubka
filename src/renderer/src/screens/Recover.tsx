import { useState } from 'react'
import type { VaultData } from '../../../shared/types'
import { failure } from '../failure'
import { AuthFrame } from './AuthFrame'
import { NewPassword } from './NewPassword'
import { focusOnMount } from '../focusOnMount'
import { useTranslation } from 'react-i18next'

export function Recover({
  onRecovered,
  onBack
}: {
  onRecovered: (data: VaultData, recoveryKey: string) => void
  onBack: () => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const [key, setKey] = useState('')
  const [password, setPassword] = useState<string | null>(null)
  const [wrong, setWrong] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const submit = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      // the submit button stays disabled until the new password is valid
      const result = await window.zarubka.recover(key, password as string)
      if (result) onRecovered(result.data, result.recoveryKey)
      else setWrong(true)
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame>
      <h2>{t('recover.title')}</h2>
      <form
        className="auth-card"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <input
          type="text"
          placeholder={t('recover.key')}
          ref={focusOnMount}
          spellCheck={false}
          value={key}
          onChange={(e) => {
            setKey(e.target.value)
            setWrong(false)
          }}
        />
        {wrong && <p className="error">{t('recover.wrongKey')}</p>}
        {error != null && <p className="error">{failure(error)}</p>}
        <NewPassword label={t('recover.newPassword')} onChange={setPassword} />
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <button type="button" className="link" onClick={onBack}>
            {t('recover.back')}
          </button>
          <button className="primary" type="submit" disabled={!key || !password || busy}>
            {busy ? t('recover.busy') : t('recover.submit')}
          </button>
        </div>
      </form>
    </AuthFrame>
  )
}
