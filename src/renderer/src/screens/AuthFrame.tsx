import type { ReactNode } from 'react'
import { LanguageSwitch } from '../components/LanguageSwitch'

function Tally(): React.JSX.Element {
  return (
    <svg width="34" height="30" viewBox="0 0 34 30" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <path d="M5 4v22M12 4v22M19 4v22M26 4v22" />
        <path className="tally-strike" d="M2 22 31 8" />
      </g>
    </svg>
  )
}

export function AuthFrame({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <main className="auth">
      <LanguageSwitch />
      <div className="auth-card">
        <div className="wordmark">
          <Tally />
          <h1>Zarubka</h1>
        </div>
        {children}
      </div>
    </main>
  )
}
