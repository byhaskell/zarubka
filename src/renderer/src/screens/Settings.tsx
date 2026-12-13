import { useEffect, useState } from 'react'
import { tagCounts } from '../../../shared/tags'
import {
  type AppStatus,
  MAX_NAME_CHARS,
  type TagStyle,
  type VaultData
} from '../../../shared/types'
import { biometricLabel } from '../biometric'
import { failure } from '../failure'
import { tagStyle } from '../view'
import { NewPassword } from './NewPassword'
import { useTranslation } from 'react-i18next'
import { LOCALE, type Language } from '../../../shared/i18n'

type Props = {
  data: VaultData
  update: (fn: (data: VaultData) => VaultData) => void
  onBackup: () => void
}

function ChangePassword(): React.JSX.Element {
  const { t } = useTranslation()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState<string | null>(null)
  const [result, setResult] = useState<'ok' | 'wrong' | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState(0)

  return (
    <form
      key={form}
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!next) return
        setBusy(true)
        setResult(null)
        setError(null)
        try {
          const ok = await window.zarubka.changePassword(current, next)
          setResult(ok ? 'ok' : 'wrong')
          if (ok) {
            setCurrent('')
            setForm((f) => f + 1)
          }
        } catch (err) {
          setError(err)
        } finally {
          setBusy(false)
        }
      }}
    >
      <input
        type="password"
        placeholder={t('settings.currentPassword')}
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
      />
      <NewPassword label={t('settings.newPassword')} onChange={setNext} />
      {result === 'ok' && <p className="hint">{t('settings.passwordChanged')}</p>}
      {result === 'wrong' && <p className="error">{t('settings.currentWrong')}</p>}
      {error != null && <p className="error">{failure(error)}</p>}
      <div className="row">
        <button type="submit" disabled={!current || !next || busy}>
          {busy ? t('settings.changingPassword') : t('settings.changePassword')}
        </button>
      </div>
    </form>
  )
}

function NewRecoveryKey(): React.JSX.Element {
  const { t } = useTranslation()
  const [password, setPassword] = useState('')
  const [key, setKey] = useState<string | null>(null)
  const [wrong, setWrong] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  if (key)
    return (
      <div className="stack">
        <div className="recovery-key">{key}</div>
        <div className="row">
          <button type="button" onClick={() => window.zarubka.saveRecoveryKeyFile(key)}>
            {t('recoveryKey.saveToFile')}
          </button>
          <button type="button" onClick={() => window.zarubka.copyRecoveryKey(key)}>
            {t('recoveryKey.copy')}
          </button>
        </div>
        <p className="error">{t('settings.oldKeyGone')}</p>
      </div>
    )

  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError(null)
        try {
          const k = await window.zarubka.regenerateRecoveryKey(password)
          setPassword('')
          if (k) setKey(k)
          else setWrong(true)
        } catch (err) {
          setError(err)
        } finally {
          setBusy(false)
        }
      }}
    >
      <p className="hint">{t('settings.newKeyReplaces')}</p>
      <input
        type="password"
        placeholder={t('settings.currentPassword')}
        value={password}
        onChange={(e) => {
          setPassword(e.target.value)
          setWrong(false)
        }}
      />
      {wrong && <p className="error">{t('auth.wrongPassword')}</p>}
      {error != null && <p className="error">{failure(error)}</p>}
      <div className="row">
        <button type="submit" disabled={!password || busy}>
          {busy ? t('settings.creatingKey') : t('settings.newKey')}
        </button>
      </div>
    </form>
  )
}

function BackupStatus({
  status
}: {
  status: { at?: string; error?: string } | null
}): React.JSX.Element | null {
  const { t, i18n } = useTranslation()
  if (!status) return null
  if (status.error)
    return <p className="error">{t('settings.backupFailed', { error: status.error })}</p>
  return (
    <p className="hint">
      {status.at
        ? t('settings.lastBackup', {
            date: new Date(status.at).toLocaleString(LOCALE[i18n.language as Language])
          })
        : t('settings.noBackups')}
    </p>
  )
}

function GlobalShortcut(): React.JSX.Element {
  const { t } = useTranslation()
  const [state, setState] = useState<{ enabled: boolean; registered: boolean } | null>(null)
  useEffect(() => {
    window.zarubka.getGlobalShortcut().then(setState)
  }, [])
  const mac = navigator.platform.startsWith('Mac')
  const keys = mac ? 'Cmd+Shift+Space' : 'Ctrl+Shift+Space'
  const capture = mac ? 'Cmd+Option+Shift+Space' : 'Ctrl+Alt+Shift+Space'
  return (
    <section>
      <h2>{t('settings.shortcut')}</h2>
      <label className="check">
        <input
          type="checkbox"
          checked={state?.enabled ?? false}
          onChange={async (e) => setState(await window.zarubka.setGlobalShortcut(e.target.checked))}
        />
        {t('settings.shortcutHint', { keys, capture })}
      </label>
      {state?.enabled && !state.registered && (
        <p className="error">{t('settings.shortcutTaken')}</p>
      )}
    </section>
  )
}

function Autostart(): React.JSX.Element {
  const { t } = useTranslation()
  const [enabled, setEnabled] = useState(false)
  useEffect(() => {
    window.zarubka.getAutostart().then(setEnabled)
  }, [])
  return (
    <section>
      <h2>{t('settings.autostart')}</h2>
      <label className="check">
        <input
          type="checkbox"
          checked={enabled}
          onChange={async (e) => setEnabled(await window.zarubka.setAutostart(e.target.checked))}
        />
        {t('settings.autostartHint')}
      </label>
    </section>
  )
}

function Reminders(): React.JSX.Element {
  const { t } = useTranslation()
  const [enabled, setEnabled] = useState(false)
  useEffect(() => {
    window.zarubka.getReminders().then(setEnabled)
  }, [])
  return (
    <section>
      <h2>{t('settings.reminders')}</h2>
      <label className="check">
        <input
          type="checkbox"
          checked={enabled}
          onChange={async (e) => setEnabled(await window.zarubka.setReminders(e.target.checked))}
        />
        {t('settings.remindersHint')}
      </label>
      <p className="hint">{t('settings.remindersPrivacy')}</p>
    </section>
  )
}

function Biometric(): React.JSX.Element | null {
  const { t } = useTranslation()
  const [status, setStatus] = useState<AppStatus | null>(null)
  const [error, setError] = useState<unknown>(null)
  useEffect(() => {
    window.zarubka.status().then(setStatus)
  }, [])
  if (!status?.biometricSupported) return null
  const label = biometricLabel(status)
  return (
    <section>
      <h2>{label}</h2>
      <label className="check">
        <input
          type="checkbox"
          checked={status.biometricEnabled}
          onChange={async (e) => {
            setError(null)
            try {
              await window.zarubka.setBiometric(e.target.checked)
            } catch (err) {
              setError(err)
            }
            setStatus(await window.zarubka.status())
          }}
        />
        {t('settings.openWith', { method: label })}
      </label>
      {error != null && <p className="error">{failure(error)}</p>}
    </section>
  )
}

export function Settings({ data, update, onBackup }: Props): React.JSX.Element {
  const { t } = useTranslation()
  const [backup, setBackup] = useState<{ at?: string; error?: string } | null>(null)
  useEffect(() => {
    window.zarubka.backupStatus().then(setBackup)
  }, [])
  const setTagStyle = (tag: string, change: Partial<TagStyle>): void =>
    update((d) => {
      const current = tagStyle(d.tags, tag)
      const next = { ...current, color: current.color || '#7a8794', ...change }
      const exists = d.tags.some((t) => t.name === tag)
      return {
        ...d,
        tags: exists ? d.tags.map((t) => (t.name === tag ? next : t)) : [...d.tags, next]
      }
    })

  return (
    <section className="results settings">
      <header className="pane-header">
        <h1>{t('settings.title')}</h1>
      </header>
      <div className="settings-body">
        <section>
          <h2>{t('settings.masterPassword')}</h2>
          <ChangePassword />
        </section>

        <section>
          <h2>{t('settings.recoveryKey')}</h2>
          <NewRecoveryKey />
        </section>

        <Biometric />

        {!navigator.platform.startsWith('Linux') && (
          <section>
            <h2>{t('settings.screen')}</h2>
            <label className="check">
              <input
                type="checkbox"
                checked={data.settings.contentProtection !== false}
                onChange={(e) => {
                  const contentProtection = e.target.checked
                  update((d) => ({ ...d, settings: { ...d.settings, contentProtection } }))
                }}
              />
              {t('settings.screenHide')}
            </label>
            <p className="hint">{t('settings.screenHint')}</p>
          </section>
        )}

        <section>
          <h2>{t('settings.editor')}</h2>
          <label className="check">
            <input
              type="checkbox"
              checked={data.settings.markdownHighlight !== false}
              onChange={(e) => {
                const markdownHighlight = e.target.checked
                update((d) => ({ ...d, settings: { ...d.settings, markdownHighlight } }))
              }}
            />
            {t('settings.markdown')}
          </label>
          <p className="hint">{t('settings.markdownHint')}</p>
        </section>

        <section>
          <h2>{t('settings.autoBackup')}</h2>
          <p className="hint">{t('settings.autoBackupHint')}</p>
          <p className="backup-dir">{data.settings.backupDir ?? t('settings.noFolder')}</p>
          {data.settings.backupDir && <BackupStatus status={backup} />}
          <div className="row">
            <button
              type="button"
              onClick={async () => {
                const backupDir = await window.zarubka.pickBackupDir()
                if (!backupDir) return
                update((d) => ({ ...d, settings: { ...d.settings, backupDir } }))
                setBackup(await window.zarubka.backupNow(backupDir))
              }}
            >
              {data.settings.backupDir ? t('settings.changeFolder') : t('settings.chooseFolder')}
            </button>
            {data.settings.backupDir && (
              <button
                type="button"
                className="link"
                onClick={() =>
                  update((d) => ({ ...d, settings: { ...d.settings, backupDir: undefined } }))
                }
              >
                {t('settings.turnOff')}
              </button>
            )}
          </div>
        </section>

        <GlobalShortcut />

        <Autostart />

        <Reminders />

        <section>
          <h2>{t('settings.autoLock')}</h2>
          <label className="check">
            {t('settings.lockAfter')}
            <input
              type="number"
              min={1}
              max={240}
              style={{ width: 80 }}
              value={data.settings.autoLockMinutes}
              onChange={(e) => {
                const minutes = Math.min(240, Math.max(1, Math.round(Number(e.target.value)) || 1))
                update((d) => ({ ...d, settings: { ...d.settings, autoLockMinutes: minutes } }))
              }}
            />
            {t('settings.minutesIdle')}
          </label>
        </section>

        <section>
          <h2>{t('settings.tagStyle')}</h2>
          <ul className="tag-styles">
            {tagCounts(data.projects, data.tags).map(({ tag }) => {
              const style = tagStyle(data.tags, tag)
              return (
                <li key={tag}>
                  <input
                    type="text"
                    aria-label={t('settings.tagIcon', { tag })}
                    className="tag-icon-input"
                    maxLength={MAX_NAME_CHARS}
                    value={style.icon}
                    onChange={(e) => setTagStyle(tag, { icon: e.target.value || '#' })}
                  />
                  <input
                    type="color"
                    aria-label={t('settings.tagColor', { tag })}
                    value={style.color || '#7a8794'}
                    onChange={(e) => setTagStyle(tag, { color: e.target.value })}
                  />
                  <span>#{tag}</span>
                </li>
              )
            })}
          </ul>
        </section>

        <section>
          <h2>{t('settings.backup')}</h2>
          <p className="hint">{t('settings.backupHint')}</p>
          <div className="row">
            <button type="button" onClick={onBackup}>
              {t('settings.backupAll')}
            </button>
          </div>
        </section>
      </div>
    </section>
  )
}
