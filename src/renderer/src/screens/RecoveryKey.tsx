import { useState } from 'react'
import { AuthFrame } from './AuthFrame'

export function RecoveryKey({
  recoveryKey,
  onContinue
}: {
  recoveryKey: string
  onContinue: () => void
}): React.JSX.Element {
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)

  return (
    <AuthFrame>
      <h2>Ключ відновлення</h2>
      <p className="hint">
        Він знадобиться, якщо ви забудете пароль. Збережіть його поза цим комп&apos;ютером: у
        менеджері паролів або на папері.
      </p>
      <div className="recovery-key">{recoveryKey}</div>
      <div className="row">
        <button type="button" onClick={() => window.zarubka.saveRecoveryKeyFile(recoveryKey)}>
          Зберегти у файл…
        </button>
        <button
          type="button"
          onClick={async () => {
            await window.zarubka.copyRecoveryKey(recoveryKey)
            setCopied(true)
          }}
        >
          Скопіювати
        </button>
      </div>
      {copied && <p className="hint">Скопійовано. Через хвилину ключ зникне з буфера обміну.</p>}
      <p className="error">Без пароля й цього ключа дані не відновити.</p>
      <label className="check">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />Я
        зберіг ключ
      </label>
      <div className="row end">
        <button type="button" className="primary" disabled={!saved} onClick={onContinue}>
          Далі
        </button>
      </div>
    </AuthFrame>
  )
}
