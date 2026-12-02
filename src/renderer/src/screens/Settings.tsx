import { useEffect, useState } from 'react'
import { tagCounts } from '../../../shared/tags'
import type { AppStatus, TagStyle, VaultData } from '../../../shared/types'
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
        setBusy(true)
        setResult(null)
        setError('')
        try {
          const ok = await window.zarubka.changePassword(current, next!)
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
          <button onClick={() => window.zarubka.saveRecoveryKeyFile(key)}>Зберегти у файл…</button>
          <button onClick={() => window.zarubka.copyRecoveryKey(key)}>Скопіювати</button>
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
            <button onClick={onBackup}>Бекап усіх проєктів…</button>
          </div>
        </section>
      </div>
    </section>
  )
}
