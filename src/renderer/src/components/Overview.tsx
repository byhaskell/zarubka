import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  byDueDate,
  daysUntil,
  EXPIRY_WARNING_DAYS,
  localToday,
  taskDate
} from '../../../shared/dates'
import { backlinks, outgoingLinks, secretBlocks, sections } from '../../../shared/overview'
import { maskRefs } from '../../../shared/secrets'
import { findTasks } from '../../../shared/tags'
import { parseTotp, totpCode } from '../../../shared/totp'
import type { Project } from '../../../shared/types'
import { PanelIcon } from './icons'

type Props = {
  project: Project
  projects: Project[]
  collapsed: boolean
  /** `line` null opens the project where it was left. */
  onOpen: (projectId: string, line: number | null) => void
  onToggle: () => void
}

const TASK_MARKER = /^\s*(?:[-*]\s+)?\[[ xX]\]\s+/
const shortDate = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`

function CopyValue({ value, keyName }: { value: string; keyName: string }): React.JSX.Element {
  const { t } = useTranslation()
  const [mark, setMark] = useState('⧉')
  const copy = async (): Promise<void> => {
    const totp = parseTotp(keyName, value)
    try {
      await window.zarubka.copySecret(totp ? await totpCode(totp, Date.now()) : value)
      setMark('✓')
    } catch {
      setMark('!')
    }
    setTimeout(() => setMark('⧉'), 1200)
  }
  return (
    <button
      type="button"
      className="overview-copy"
      aria-label={t('editor.copyValue')}
      onClick={copy}
    >
      {mark}
    </button>
  )
}

/** The state of the open project at a glance: outline, tasks, secrets and links. */
export function Overview({
  project,
  projects,
  collapsed,
  onOpen,
  onToggle
}: Props): React.JSX.Element {
  const { t } = useTranslation()
  const today = localToday()
  const toc = useMemo(() => sections(project.content), [project.content])
  const open = useMemo(() => maskRefs(byDueDate(findTasks([project], false)), [project]), [project])
  const doneCount = useMemo(() => findTasks([project], true).length, [project])
  const secrets = useMemo(() => secretBlocks(project.content), [project.content])
  const linksOut = useMemo(() => outgoingLinks(project, projects), [project, projects])
  const linksIn = useMemo(
    () => maskRefs(backlinks(project, projects), projects),
    [project, projects]
  )

  const overdue = open.filter((r) => (taskDate(r.text) ?? today) < today).length
  const expiring = secrets.filter(
    (s) => s.expires && daysUntil(s.expires, today) <= EXPIRY_WARNING_DAYS
  ).length

  if (collapsed)
    return (
      <aside className="overview collapsed" aria-label={t('overview.title')}>
        <button
          type="button"
          className="overview-toggle"
          aria-label={t('overview.show')}
          title={t('overview.show')}
          onClick={onToggle}
        >
          <PanelIcon />
        </button>
        {overdue > 0 && (
          <span className="overview-badge late" title={t('overview.overdueTasks')}>
            {overdue}
          </span>
        )}
        {expiring > 0 && (
          <span className="overview-badge soon" title={t('overview.expiringSecrets')}>
            {expiring}
          </span>
        )}
      </aside>
    )

  const when = (due: string): { text: string; tone: string } => {
    const days = daysUntil(due, today)
    if (days < 0) return { text: t('overview.overdueBy', { n: -days }), tone: 'late' }
    if (days === 0) return { text: t('overview.today'), tone: 'today' }
    return { text: t('overview.inDays', { n: days }), tone: '' }
  }
  const expiry = (iso: string): { text: string; tone: string } => {
    const days = daysUntil(iso, today)
    const date = shortDate(iso)
    if (days < 0) return { text: t('overview.expired', { date }), tone: 'late' }
    if (days <= EXPIRY_WARNING_DAYS) return { text: t('overview.expires', { date }), tone: 'soon' }
    return { text: t('overview.until', { date }), tone: '' }
  }
  const empty =
    !toc.length &&
    !open.length &&
    !doneCount &&
    !secrets.length &&
    !linksOut.length &&
    !linksIn.length

  return (
    <aside className="overview" aria-label={t('overview.title')}>
      <header className="overview-head">
        <h2>{t('overview.title')}</h2>
        <button
          type="button"
          className="overview-toggle"
          aria-label={t('overview.hide')}
          title={t('overview.hide')}
          onClick={onToggle}
        >
          <PanelIcon />
        </button>
      </header>
      <div className="overview-body">
        {empty && <p className="hint overview-empty">{t('overview.empty')}</p>}
        {toc.length > 0 && (
          <section className="overview-block" aria-labelledby="overview-toc">
            <h3 id="overview-toc">{t('overview.outline')}</h3>
            {toc.map((s) => (
              <button
                key={s.line}
                type="button"
                className={`overview-row level-${s.level}`}
                onClick={() => onOpen(project.id, s.line)}
              >
                <span className="overview-text">{s.text}</span>
                {s.total > 0 && (
                  <span className="overview-meter">
                    <i>
                      <b style={{ width: `${(s.done / s.total) * 100}%` }} />
                    </i>
                    {t('overview.progress', { done: s.done, total: s.total })}
                  </span>
                )}
              </button>
            ))}
          </section>
        )}
        {(open.length > 0 || doneCount > 0) && (
          <section className="overview-block" aria-labelledby="overview-tasks">
            <h3 id="overview-tasks">{t('overview.tasks')}</h3>
            {overdue > 0 && (
              <span className="overview-late">{t('overview.overdueCount', { n: overdue })}</span>
            )}
            {open.map((r) => {
              const due = taskDate(r.text)
              const w = due && when(due)
              return (
                <button
                  key={r.line}
                  type="button"
                  className={`overview-task ${w ? w.tone : ''}`}
                  onClick={() => onOpen(project.id, r.line)}
                >
                  <span className="overview-text">
                    {r.text.replace(TASK_MARKER, '').replace(/\s*@\S+/g, '')}
                  </span>
                  {due && w && (
                    <>
                      <span className="overview-date">{shortDate(due)}</span>
                      <span className="overview-when">{w.text}</span>
                    </>
                  )}
                </button>
              )
            })}
            {doneCount > 0 && <p className="hint">{t('overview.doneCount', { n: doneCount })}</p>}
          </section>
        )}
        {secrets.length > 0 && (
          <section className="overview-block" aria-labelledby="overview-secrets">
            <h3 id="overview-secrets">{t('overview.secrets')}</h3>
            {secrets.map((s) => {
              const e = s.expires && expiry(s.expires)
              return (
                <div key={s.line} className="overview-cred">
                  <button
                    type="button"
                    className="overview-cred-title"
                    onClick={() => onOpen(project.id, s.line)}
                  >
                    <b>{s.title || t('overview.untitled')}</b>
                    {e && <span className={`overview-expiry ${e.tone}`}>{e.text}</span>}
                  </button>
                  <dl>
                    {s.fields.map((f) => (
                      <div key={f.line}>
                        <dt>{f.key}</dt>
                        <dd>••••••••</dd>
                        <CopyValue value={f.value} keyName={f.key} />
                      </div>
                    ))}
                  </dl>
                </div>
              )
            })}
          </section>
        )}
        {(linksOut.length > 0 || linksIn.length > 0) && (
          <section className="overview-block" aria-labelledby="overview-links">
            <h3 id="overview-links">{t('overview.links')}</h3>
            {linksOut.length > 0 && <p className="overview-sub">{t('overview.linksOut')}</p>}
            {linksOut.map((r) => (
              <button
                key={r.projectId}
                type="button"
                className="overview-row"
                onClick={() => onOpen(r.projectId, null)}
              >
                <span className="overview-text">{r.projectName}</span>
                <span className="overview-ref">{t('overview.line', { n: r.line + 1 })}</span>
              </button>
            ))}
            {linksIn.length > 0 && <p className="overview-sub">{t('overview.linksIn')}</p>}
            {linksIn.map((r) => (
              <button
                key={`${r.projectId}:${r.line}`}
                type="button"
                className="overview-row mention"
                onClick={() => onOpen(r.projectId, r.line)}
              >
                <span className="overview-text">{r.projectName}</span>
                <span className="overview-context">{r.text.trim()}</span>
              </button>
            ))}
          </section>
        )}
      </div>
    </aside>
  )
}
