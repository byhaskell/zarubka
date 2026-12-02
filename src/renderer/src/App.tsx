import { useCallback, useEffect, useRef, useState } from 'react'
import type { VaultData } from '../../shared/types'
import { AuthFrame } from './screens/AuthFrame'
import { Recover } from './screens/Recover'
import { RecoveryKey } from './screens/RecoveryKey'
import { Setup } from './screens/Setup'
import { Unlock } from './screens/Unlock'
import { useIdleLock } from './useIdleLock'

type Phase = 'loading' | 'error' | 'setup' | 'showRecovery' | 'locked' | 'recover' | 'unlocked'

function App(): React.JSX.Element {
  const [phase, setPhase] = useState<Phase>('loading')
  const [error, setError] = useState('')
  const [data, setData] = useState<VaultData | null>(null)
  const [recoveryKey, setRecoveryKey] = useState('')

  useEffect(() => {
    window.zarubka
      .status()
      .then((s) => setPhase(s.vault === 'new' ? 'setup' : 'locked'))
      .catch((e: Error) => {
        setError(e.message)
        setPhase('error')
      })
  }, [])

  const lockNow = useCallback(async () => {
    await window.zarubka.lock()
    setData(null)
    setRecoveryKey('')
    setPhase('locked')
  }, [])

  const lockRef = useRef(lockNow)
  useEffect(() => {
    lockRef.current = lockNow
  })
  useEffect(() => window.zarubka.onLockRequest(() => lockRef.current()), [])

  useIdleLock(data ? data.settings.autoLockMinutes : null, lockNow)

  const showKey = (d: VaultData, key: string): void => {
    setData(d)
    setRecoveryKey(key)
    setPhase('showRecovery')
  }

  switch (phase) {
    case 'loading':
      return <AuthFrame>{null}</AuthFrame>
    case 'error':
      return (
        <AuthFrame>
          <p className="error">Файл сховища пошкоджено або не читається.</p>
          <p className="hint">Програма нічого в ньому не змінювала.</p>
          <p className="error-details">{error}</p>
        </AuthFrame>
      )
    case 'setup':
      return <Setup onDone={showKey} />
    case 'showRecovery':
      return (
        <RecoveryKey
          recoveryKey={recoveryKey}
          onContinue={() => {
            setRecoveryKey('')
            setPhase('unlocked')
          }}
        />
      )
    case 'locked':
      return (
        <Unlock
          onUnlocked={(d) => {
            setData(d)
            setPhase('unlocked')
          }}
          onForgot={() => setPhase('recover')}
        />
      )
    case 'recover':
      return <Recover onRecovered={showKey} onBack={() => setPhase('locked')} />
    case 'unlocked':
      return (
        <main style={{ padding: 24 }}>
          <p>Проєктів: {data?.projects.length}</p>
          <button onClick={lockNow}>Заблокувати</button>
        </main>
      )
  }
}

export default App
