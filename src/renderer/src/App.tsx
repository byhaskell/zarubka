import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppStatus, VaultData } from '../../shared/types'
import { biometricLabel } from './biometric'
import { TrashOriginals } from './components/TrashOriginals'
import { importTextFilesInto } from './importProjects'
import { AuthFrame } from './screens/AuthFrame'
import { Recover } from './screens/Recover'
import { RecoveryKey } from './screens/RecoveryKey'
import { Setup } from './screens/Setup'
import { Unlock } from './screens/Unlock'
import { useAutosave } from './useAutosave'
import { useIdleLock } from './useIdleLock'
import { Workspace } from './Workspace'

type Phase =
  | 'loading'
  | 'error'
  | 'setup'
  | 'showRecovery'
  | 'offerBiometric'
  | 'welcome'
  | 'locked'
  | 'recover'
  | 'unlocked'

function App(): React.JSX.Element {
  const [phase, setPhase] = useState<Phase>('loading')
  const [error, setError] = useState('')
  const [data, setData] = useState<VaultData | null>(null)
  const [recoveryKey, setRecoveryKey] = useState('')
  const [afterKey, setAfterKey] = useState<'welcome' | 'unlocked'>('unlocked')
  const [status, setStatus] = useState<AppStatus | null>(null)
  const [autoPrompt, setAutoPrompt] = useState(true)
  const [imported, setImported] = useState(0)

  useEffect(() => {
    window.zarubka
      .status()
      .then((s) => {
        setStatus(s)
        setPhase(s.vault === 'new' ? 'setup' : 'locked')
      })
      .catch((e: Error) => {
        setError(e.message)
        setPhase('error')
      })
  }, [])

  const { flush, error: saveError, clearError } = useAutosave(data)

  const lockNow = useCallback(async () => {
    try {
      await flush()
    } catch {
      // the failure is already on screen; an unlocked app left unattended is worse
    }
    await window.zarubka.lock()
    const next = await window.zarubka.status()
    setData(null)
    clearError()
    setRecoveryKey('')
    setAutoPrompt(false)
    setStatus(next)
    setPhase('locked')
  }, [flush, clearError])

  const lockRef = useRef(lockNow)
  useEffect(() => {
    lockRef.current = lockNow
  })
  useEffect(() => window.zarubka.onLockRequest(() => lockRef.current()), [])

  useIdleLock(data ? data.settings.autoLockMinutes : null, lockNow)

  const showKey = (d: VaultData, key: string, next: 'welcome' | 'unlocked'): void => {
    setAfterKey(next)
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
      return <Setup onDone={(d, key) => showKey(d, key, 'welcome')} />
    case 'showRecovery':
      return (
        <RecoveryKey
          recoveryKey={recoveryKey}
          onContinue={() => {
            setRecoveryKey('')
            setPhase(
              afterKey === 'welcome' && status?.biometricSupported ? 'offerBiometric' : afterKey
            )
          }}
        />
      )
    case 'offerBiometric':
      return (
        <AuthFrame>
          <h2>Входити через {biometricLabel(status!)}?</h2>
          <p className="hint">
            Пароль лишається запасним способом. Вимкнути можна будь-коли в налаштуваннях.
          </p>
          <div className="row end">
            <button onClick={() => setPhase('welcome')}>Ні, лише пароль</button>
            <button
              className="primary"
              onClick={async () => {
                await window.zarubka.setBiometric(true)
                setPhase('welcome')
              }}
            >
              Увімкнути
            </button>
          </div>
        </AuthFrame>
      )
    case 'welcome':
      return (
        <AuthFrame>
          {imported > 0 ? (
            <TrashOriginals count={imported} flush={flush} onDone={() => setPhase('unlocked')} />
          ) : (
            <>
              <h2>Перенести наявні нотатки?</h2>
              <p className="hint">Кожен md або txt файл стане окремим проєктом.</p>
              <div className="row end">
                <button onClick={() => setPhase('unlocked')}>Пропустити</button>
                <button
                  className="primary"
                  onClick={async () => {
                    const count = await importTextFilesInto((fn) => setData((d) => (d ? fn(d) : d)))
                    if (count > 0) setImported(count)
                  }}
                >
                  Вибрати файли…
                </button>
              </div>
            </>
          )}
        </AuthFrame>
      )
    case 'locked':
      return (
        <Unlock
          biometric={status?.biometricEnabled ? biometricLabel(status) : null}
          autoPrompt={autoPrompt}
          onUnlocked={(d) => {
            setData(d)
            setPhase('unlocked')
          }}
          onForgot={() => setPhase('recover')}
        />
      )
    case 'recover':
      return (
        <Recover
          onRecovered={(d, key) => showKey(d, key, 'unlocked')}
          onBack={() => setPhase('locked')}
        />
      )
    case 'unlocked':
      return (
        <Workspace
          data={data!}
          update={(fn) => setData((d) => (d ? fn(d) : d))}
          flush={flush}
          saveError={saveError}
          onLock={lockNow}
        />
      )
  }
}

export default App
