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

type Props = {
  data: VaultData
  update: (fn: (data: VaultData) => VaultData) => void
  onBackup: () => void
}

function ChangePassword(): React.JSX.Element {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState<string | null>(null)
  const [result, setResult] = useState<'ok' | 'wrong' | null>(null)
  const [error, setError] = useState('')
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
        setError('')
        try {
          const ok = await window.zarubka.changePassword(current, next)
          setResult(ok ? 'ok' : 'wrong')
          if (ok) {
            setCurrent('')
            setForm((f) => f + 1)
          }
        } catch (err) {
          setError(failure(err))
        } finally {
          setBusy(false)
        }
      }}
    >
      <input
        type="password"
        placeholder="Поточний пароль"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
      />
      <NewPassword label="Новий пароль" onChange={setNext} />
      {result === 'ok' && <p className="hint">Пароль змінено.</p>}
      {result === 'wrong' && <p className="error">Поточний пароль невірний</p>}
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="submit" disabled={!current || !next || busy}>
          {busy ? 'Змінюю пароль…' : 'Змінити пароль'}
        </button>
      </div>
    </form>
  )
}

function NewRecoveryKey(): React.JSX.Element {
  const [password, setPassword] = useState('')
  const [key, setKey] = useState<string | null>(null)
  const [wrong, setWrong] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (key)
    return (
      <div className="stack">
        <div className="recovery-key">{key}</div>
        <div className="row">
          <button type="button" onClick={() => window.zarubka.saveRecoveryKeyFile(key)}>
            Зберегти у файл…
          </button>
          <button type="button" onClick={() => window.zarubka.copyRecoveryKey(key)}>
            Скопіювати
          </button>
        </div>
        <p className="error">Старий ключ більше не діє. Збережіть цей.</p>
      </div>
    )

  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError('')
        try {
          const k = await window.zarubka.regenerateRecoveryKey(password)
          setPassword('')
          if (k) setKey(k)
          else setWrong(true)
        } catch (err) {
          setError(failure(err))
        } finally {
          setBusy(false)
        }
      }}
    >
      <p className="hint">Новий ключ замінить старий.</p>
      <input
        type="password"
        placeholder="Поточний пароль"
        value={password}
        onChange={(e) => {
          setPassword(e.target.value)
          setWrong(false)
        }}
      />
      {wrong && <p className="error">Невірний пароль</p>}
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="submit" disabled={!password || busy}>
          {busy ? 'Створюю ключ…' : 'Створити новий ключ'}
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
  if (!status) return null
  if (status.error) return <p className="error">Останній бекап не вдався: {status.error}</p>
  return (
    <p className="hint">
      {status.at
        ? `Останній бекап: ${new Date(status.at).toLocaleString('uk-UA')}`
        : 'Бекапів у цій теці ще немає.'}
    </p>
  )
}

function GlobalShortcut(): React.JSX.Element {
  const [state, setState] = useState<{ enabled: boolean; registered: boolean } | null>(null)
  useEffect(() => {
    window.zarubka.getGlobalShortcut().then(setState)
  }, [])
  const keys = navigator.platform.startsWith('Mac') ? 'Cmd+Shift+Space' : 'Ctrl+Shift+Space'
  return (
    <section>
      <h2>Глобальна клавіша</h2>
      <label className="check">
        <input
          type="checkbox"
          checked={state?.enabled ?? false}
          onChange={async (e) => setState(await window.zarubka.setGlobalShortcut(e.target.checked))}
        />
        {keys} показує або ховає Zarubka з будь-якої програми
      </label>
      {state?.enabled && !state.registered && (
        <p className="error">Комбінація зайнята іншою програмою.</p>
      )}
    </section>
  )
}

function Biometric(): React.JSX.Element | null {
  const [status, setStatus] = useState<AppStatus | null>(null)
  const [error, setError] = useState('')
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
            setError('')
            try {
              await window.zarubka.setBiometric(e.target.checked)
            } catch (err) {
              setError(failure(err))
            }
            setStatus(await window.zarubka.status())
          }}
        />
        Відкривати через {label}
      </label>
      {error && <p className="error">{error}</p>}
    </section>
  )
}

export function Settings({ data, update, onBackup }: Props): React.JSX.Element {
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
        <h1>Налаштування</h1>
      </header>
      <div className="settings-body">
        <section>
          <h2>Майстер-пароль</h2>
          <ChangePassword />
        </section>

        <section>
          <h2>Ключ відновлення</h2>
          <NewRecoveryKey />
        </section>

        <Biometric />

        {!navigator.platform.startsWith('Linux') && (
          <section>
            <h2>Запис екрана</h2>
            <label className="check">
              <input
                type="checkbox"
                checked={data.settings.contentProtection !== false}
                onChange={(e) => {
                  const contentProtection = e.target.checked
                  update((d) => ({ ...d, settings: { ...d.settings, contentProtection } }))
                }}
              />
              Ховати вікно від запису екрана, демонстрації й скриншотів
            </label>
            <p className="hint">
              На Windows записи екрана й демонстрація в Zoom чи Meet бачать замість Zarubka порожнє
              вікно. На macOS 15 і новіших частина програм усе одно бачить вікно: Apple не дає це
              заборонити. Вимкніть, якщо треба показати нотатки на дзвінку чи зробити скриншот.
            </p>
          </section>
        )}

        <section>
          <h2>Редактор</h2>
          <label className="check">
            <input
              type="checkbox"
              checked={data.settings.markdownHighlight !== false}
              onChange={(e) => {
                const markdownHighlight = e.target.checked
                update((d) => ({ ...d, settings: { ...d.settings, markdownHighlight } }))
              }}
            />
            Підсвічувати Markdown: заголовки #, **жирний**, списки
          </label>
          <p className="hint">Вимкніть, якщо вставлений текст виглядає як форматований.</p>
        </section>

        <section>
          <h2>Автобекап</h2>
          <p className="hint">
            Раз на день зашифрована копія сховища кладеться в обрану теку; зберігаються останні 14.
            Відкривається через «Імпорт» майстер-паролем.
          </p>
          <p className="backup-dir">
            {data.settings.backupDir ?? 'Тека не вибрана: бекап вимкнено'}
          </p>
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
              {data.settings.backupDir ? 'Змінити теку…' : 'Вибрати теку…'}
            </button>
            {data.settings.backupDir && (
              <button
                type="button"
                className="link"
                onClick={() =>
                  update((d) => ({ ...d, settings: { ...d.settings, backupDir: undefined } }))
                }
              >
                Вимкнути
              </button>
            )}
          </div>
        </section>

        <GlobalShortcut />

        <section>
          <h2>Автоблокування</h2>
          <label className="check">
            Блокувати після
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
            хв без дій
          </label>
        </section>

        <section>
          <h2>Вигляд тегів</h2>
          <ul className="tag-styles">
            {tagCounts(data.projects, data.tags).map(({ tag }) => {
              const style = tagStyle(data.tags, tag)
              return (
                <li key={tag}>
                  <input
                    type="text"
                    aria-label={`Іконка тегу ${tag}`}
                    className="tag-icon-input"
                    maxLength={MAX_NAME_CHARS}
                    value={style.icon}
                    onChange={(e) => setTagStyle(tag, { icon: e.target.value || '#' })}
                  />
                  <input
                    type="color"
                    aria-label={`Колір тегу ${tag}`}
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
          <h2>Бекап</h2>
          <p className="hint">
            Зашифрований файл з усіма проєктами. Зберігайте його поза цим диском.
          </p>
          <div className="row">
            <button type="button" onClick={onBackup}>
              Бекап усіх проєктів…
            </button>
          </div>
        </section>
      </div>
    </section>
  )
}
