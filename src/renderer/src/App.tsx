import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppStatus, LockReason, VaultData } from '../../shared/types'
import { purgeTrash, withLine } from '../../shared/projects'
import { failure } from './failure'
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
import type { View } from './view'
import { useTranslation } from 'react-i18next'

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

function App(): React.JSX.Element | null {
  const { t } = useTranslation()
  const [phase, setPhase] = useState<Phase>('loading')
  const [error, setError] = useState('')
  const [recoveryKey, setRecoveryKey] = useState('')
  const [afterKey, setAfterKey] = useState<'welcome' | 'unlocked'>('unlocked')
  const [status, setStatus] = useState<AppStatus | null>(null)
  const [imported, setImported] = useState(0)
  const [openRequest, setOpenRequest] = useState<{ id: string } | null>(null)
  const lastView = useRef<View | null>(null)
  const [lockedBySystem, setLockedBySystem] = useState(false)
  const [systemUnlocks, setSystemUnlocks] = useState(0)
  const [biometricError, setBiometricError] = useState<unknown>(null)
  const [importError, setImportError] = useState<unknown>(null)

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

  const {
    data,
    load,
    update,
    flush,
    error: saveError,
    clearError,
    status: saveStatus
  } = useAutosave()

  const lockNow = useCallback(
    async (reason: LockReason = 'user') => {
      try {
        await flush()
      } catch {
        // the failure is already on screen; an unlocked app left unattended is worse
      }
      await window.zarubka.lock()
      const next = await window.zarubka.status()
      load(null)
      clearError()
      setRecoveryKey('')
      setOpenRequest(null)
      setLockedBySystem(reason === 'system')
      setStatus(next)
      setPhase('locked')
    },
    [flush, clearError, load]
  )

  const lockRef = useRef(lockNow)
  useEffect(() => {
    lockRef.current = lockNow
  })
  useEffect(() => window.zarubka.onLockRequest((reason) => lockRef.current(reason)), [])
  useEffect(() => window.zarubka.onSystemUnlock(() => setSystemUnlocks((n) => n + 1)), [])
  // a new object each time, so asking for the same project again still opens it
  useEffect(() => window.zarubka.onOpenProject((id) => setOpenRequest({ id })), [])

  useEffect(
    () =>
      window.zarubka.onCapture((id, text) =>
        update((d) => withLine(d, id, text, new Date().toISOString()))
      ),
    [update]
  )

  useIdleLock(data ? data.settings.autoLockMinutes : null, () => lockNow())

  const showKey = (d: VaultData, key: string, next: 'welcome' | 'unlocked'): void => {
    setAfterKey(next)
    load(d)
    setRecoveryKey(key)
    setPhase('showRecovery')
  }

  switch (phase) {
    case 'loading':
      return <AuthFrame>{null}</AuthFrame>
    case 'error':
      return (
        <AuthFrame>
          <p className="error">{t('welcome.damaged')}</p>
          <p className="hint">{t('welcome.untouched')}</p>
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
          {/* offered only once the status said biometrics are supported */}
          <h2>{t('welcome.biometricTitle', { method: biometricLabel(status as AppStatus) })}</h2>
          <p className="hint">{t('welcome.biometricHint')}</p>
          {biometricError != null && <p className="error">{failure(biometricError)}</p>}
          <div className="row end">
            <button type="button" onClick={() => setPhase('welcome')}>
              {t('welcome.passwordOnly')}
            </button>
            <button
              type="button"
              className="primary"
              onClick={async () => {
                try {
                  await window.zarubka.setBiometric(true)
                  setPhase('welcome')
                } catch (err) {
                  setBiometricError(err)
                }
              }}
            >
              {t('welcome.enable')}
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
              <h2>{t('welcome.importTitle')}</h2>
              <p className="hint">{t('welcome.importHint')}</p>
              <div className="row end">
                <button type="button" onClick={() => setPhase('unlocked')}>
                  {t('welcome.skip')}
                </button>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    setImportError(null)
                    try {
                      const count = await importTextFilesInto(update)
                      if (count > 0) setImported(count)
                    } catch (err) {
                      setImportError(err)
                    }
                  }}
                >
                  {t('welcome.chooseFiles')}
                </button>
              </div>
              {importError != null && <p className="error">{failure(importError)}</p>}
            </>
          )}
        </AuthFrame>
      )
    case 'locked':
      return (
        <Unlock
          biometric={status?.biometricEnabled ? biometricLabel(status) : null}
          waitForSystemUnlock={lockedBySystem}
          systemUnlocks={systemUnlocks}
          onUnlocked={(d) => {
            load(d)
            // expired trash must leave the disk too, not only this screen
            const purged = purgeTrash(d, new Date())
            if (purged.trash?.length !== d.trash?.length) update(() => purged)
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
        data && (
          <Workspace
            data={data}
            update={update}
            flush={flush}
            saveError={saveError}
            saveStatus={saveStatus}
            openRequest={openRequest}
            lastView={lastView.current}
            onViewChange={(next) => {
              lastView.current = next
            }}
            onLock={() => lockNow()}
          />
        )
      )
  }
}

export default App
