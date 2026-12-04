import { useState } from 'react'
import { AuthFrame } from './AuthFrame'
import { useTranslation } from 'react-i18next'

export function RecoveryKey({
  recoveryKey,
  onContinue
}: {
  recoveryKey: string
  onContinue: () => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)

  return (
    <AuthFrame>
      <h2>{t('recoveryKey.title')}</h2>
      <p className="hint">{t('recoveryKey.hint')}</p>
      <div className="recovery-key">{recoveryKey}</div>
      <div className="row">
        <button type="button" onClick={() => window.zarubka.saveRecoveryKeyFile(recoveryKey)}>
          {t('recoveryKey.saveToFile')}
        </button>
        <button
          type="button"
          onClick={async () => {
            await window.zarubka.copyRecoveryKey(recoveryKey)
            setCopied(true)
          }}
        >
          {t('recoveryKey.copy')}
        </button>
      </div>
      {copied && <p className="hint">{t('recoveryKey.copied')}</p>}
      <p className="error">{t('recoveryKey.noWayBack')}</p>
      <label className="check">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
        {t('recoveryKey.saved')}
      </label>
      <div className="row end">
        <button type="button" className="primary" disabled={!saved} onClick={onContinue}>
          {t('recoveryKey.next')}
        </button>
      </div>
    </AuthFrame>
  )
}
