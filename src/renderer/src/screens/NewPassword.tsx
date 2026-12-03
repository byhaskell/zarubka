import { useState } from 'react'
import { isWeakPassword, passwordProblem } from './password'
import { focusOnMount } from '../focusOnMount'

export function NewPassword({
  label,
  onChange
}: {
  label: string
  onChange: (password: string | null) => void
}): React.JSX.Element {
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
        placeholder="Повторіть пароль"
        value={repeat}
        onChange={(e) => update(password, e.target.value)}
      />
      {password && repeat && problem && <p className="error">{problem}</p>}
      {!problem && isWeakPassword(password) && (
        <p className="hint">
          Слабкий пароль: його можна підібрати. Надійніше 12+ символів або кілька випадкових слів.
        </p>
      )}
    </>
  )
}
