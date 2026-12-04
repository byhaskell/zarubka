import { useState } from 'react'
import { isWeakPassword, passwordProblem } from './password'
import { focusOnMount } from '../focusOnMount'
import { useTranslation } from 'react-i18next'

export function NewPassword({
  label,
  onChange
}: {
  label: string
  onChange: (password: string | null) => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const problem = passwordProblem(password, repeat)

  const update = (p: string, r: string): void => {
    setPassword(p)
    setRepeat(r)
    onChange(passwordProblem(p, r) ? null : p)
  }

  return (
    <>
      <input
        type="password"
        placeholder={label}
        ref={focusOnMount}
        value={password}
        onChange={(e) => update(e.target.value, repeat)}
      />
      <input
        type="password"
        placeholder={t('auth.repeatPassword')}
        value={repeat}
        onChange={(e) => update(password, e.target.value)}
      />
      {password && repeat && problem && <p className="error">{problem}</p>}
      {!problem && isWeakPassword(password) && <p className="hint">{t('auth.weak')}</p>}
    </>
  )
}
