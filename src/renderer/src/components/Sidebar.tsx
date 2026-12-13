import { LanguageSwitch } from './LanguageSwitch'
import { useDeferredValue, useMemo, useState } from 'react'
import {
  childrenOf,
  isSubproject,
  orderedProjects,
  withoutTemplates
} from '../../../shared/projects'
import { openTaskCount, tagCounts } from '../../../shared/tags'
import { expiringSecretCount, localToday, urgentTaskCount } from '../../../shared/dates'
import { isSecretTag } from '../../../shared/secrets'
import { MAX_NAME_CHARS, type Project, type VaultData } from '../../../shared/types'
import { tagStyle, type View } from '../view'
import { ImportIcon, LockIcon, SettingsIcon } from './icons'
import { ProjectMenu } from './ProjectMenu'
import { ConfirmDialog } from './ConfirmDialog'
import { Picker } from './Picker'
import { focusOnMount } from '../focusOnMount'
import { useTranslation } from 'react-i18next'

type Props = {
  data: VaultData
  view: View
  onView: (view: View) => void
  /** Creates a project (under `parentId`, as a copy of `templateId`) and returns its id. */
  onCreate: (parentId?: string, templateId?: string) => string
  onRename: (id: string, name: string) => void
  /** Moves the project and its subprojects to the trash. */
  onDelete: (id: string) => void
  onMove: (id: string, targetId: string | null) => void
  onTemplate: (id: string, template: boolean) => void
  onPin: (id: string, pinned: boolean) => void
  onHistory: (id: string) => void
  /** Deletes everything in the trash for good. */
  onEmptyTrash: () => void
  onExport: (id: string) => void
  onImport: () => void
  onLock: () => void
  searchField: React.Ref<HTMLInputElement>
}

export function Sidebar(props: Props): React.JSX.Element {
  const { t } = useTranslation()
  const { data, view, onView } = props
  const [query, setQuery] = useState('')
  // counting scans every project; let typing win and recount when the editor is idle
  const all = useDeferredValue(data.projects)
  const projects = useMemo(() => withoutTemplates(all), [all])
  const templates = data.projects.filter((p) => p.template)
  const [choosing, setChoosing] = useState(false)
  const openTasks = useMemo(() => openTaskCount(projects), [projects])
  const urgent = useMemo(() => urgentTaskCount(projects, localToday()) > 0, [projects])
  const expiring = useMemo(() => expiringSecretCount(projects, localToday()) > 0, [projects])
  const counts = useMemo(() => tagCounts(projects, data.tags), [projects, data.tags])
  const [renaming, setRenaming] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null)
  const menuProject = menu ? data.projects.find((p) => p.id === menu.id) : undefined
  const [deleting, setDeleting] = useState<string | null>(null)
  const [emptying, setEmptying] = useState(false)
  const deletingProject = data.projects.find((p) => p.id === deleting)
  const deletingChildren = deleting ? childrenOf(data.projects, deleting).length : 0
  const trash = data.trash ?? []
  const trashCount = trash.filter(
    (e) => !trash.some((t) => t.project.id === e.project.parentId)
  ).length
  const commitName = (id: string, value: string): void => {
    if (value.trim()) props.onRename(id, value.trim())
    setRenaming(null)
  }
  const isActive = (match: Partial<View> & { kind: View['kind'] }): boolean =>
    Object.entries(match).every(([k, v]) => (view as Record<string, unknown>)[k] === v)

  const item = (p: Project): React.JSX.Element => {
    const isChild = isSubproject(p, data.projects)
    if (renaming === p.id)
      return (
        <li key={p.id} className={isChild ? 'child' : ''}>
          <input
            type="text"
            ref={focusOnMount}
            aria-label={t('sidebar.projectName')}
            maxLength={MAX_NAME_CHARS}
            defaultValue={p.name}
            onFocus={(e) => e.target.select()}
            onBlur={(e) => commitName(p.id, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitName(p.id, e.currentTarget.value)
              if (e.key === 'Escape') setRenaming(null)
            }}
          />
        </li>
      )
    return (
      <li
        key={p.id}
        className={[isChild ? 'child' : '', isActive({ kind: 'project', id: p.id }) ? 'active' : '']
          .join(' ')
          .trim()}
      >
        <button
          type="button"
          className="side-item"
          onClick={() => onView({ kind: 'project', id: p.id })}
          onDoubleClick={() => setRenaming(p.id)}
          title={t('sidebar.renameHint')}
        >
          {p.pinned && <span aria-hidden="true">📌</span>}
          <span className="side-name">{p.name}</span>
        </button>
        <button
          type="button"
          className="icon more"
          title={t('sidebar.actions')}
          aria-label={t('sidebar.actionsFor', { name: p.name })}
          onClick={(e) => setMenu({ id: p.id, x: e.clientX, y: e.clientY })}
        >
          ⋯
        </button>
      </li>
    )
  }

  return (
    <nav className="sidebar">
      <input
        type="search"
        ref={props.searchField}
        placeholder={t('sidebar.search')}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          if (e.target.value.trim()) onView({ kind: 'search', query: e.target.value })
        }}
      />

      <div className="side-heading">
        <h2>{t('sidebar.projects')}</h2>
        <button
          type="button"
          className="icon"
          title={t('sidebar.newProject')}
          onClick={() => (templates.length > 0 ? setChoosing(true) : setRenaming(props.onCreate()))}
        >
          +
        </button>
      </div>
      <ul className="side-list">{orderedProjects(withoutTemplates(data.projects)).map(item)}</ul>
      {templates.length > 0 && (
        <>
          <div className="side-heading">
            <h2>{t('sidebar.templates')}</h2>
          </div>
          <ul className="side-list templates">{templates.map(item)}</ul>
        </>
      )}
      {choosing && (
        <Picker
          title={t('sidebar.newProject')}
          placeholder={t('sidebar.templatePlaceholder')}
          items={[
            { key: '', label: t('sidebar.emptyProject') },
            ...templates.map((p) => ({ key: p.id, label: p.name }))
          ]}
          onPick={(key) => {
            setChoosing(false)
            setRenaming(props.onCreate(undefined, key || undefined))
          }}
          onClose={() => setChoosing(false)}
        />
      )}
      {trashCount > 0 && (
        <ul className="side-list">
          <li className={view.kind === 'trash' ? 'active' : ''}>
            <button
              type="button"
              className="side-item muted"
              onClick={() => onView({ kind: 'trash' })}
            >
              {t('sidebar.trash')}
              <span className="count">{trashCount}</span>
            </button>
            <button
              type="button"
              className="icon more"
              title={t('trash.emptyAll')}
              aria-label={t('trash.emptyAll')}
              onClick={() => setEmptying(true)}
            >
              ×
            </button>
          </li>
        </ul>
      )}
      {menuProject && menu && (
        <ProjectMenu
          project={menuProject}
          projects={data.projects}
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          onNewSubproject={() => {
            setMenu(null)
            setRenaming(props.onCreate(menuProject.id))
          }}
          onRename={() => {
            setMenu(null)
            setRenaming(menuProject.id)
          }}
          onMove={(target) => {
            setMenu(null)
            props.onMove(menuProject.id, target)
          }}
          onExport={() => {
            setMenu(null)
            props.onExport(menuProject.id)
          }}
          onHistory={() => {
            setMenu(null)
            props.onHistory(menuProject.id)
          }}
          onTemplate={() => {
            setMenu(null)
            props.onTemplate(menuProject.id, !menuProject.template)
          }}
          onPin={() => {
            setMenu(null)
            props.onPin(menuProject.id, !menuProject.pinned)
          }}
          onDelete={() => {
            setMenu(null)
            setDeleting(menuProject.id)
          }}
        />
      )}
      {deletingProject && (
        <ConfirmDialog
          question={t('sidebar.confirmDelete', {
            name: deletingProject.name,
            extra: deletingChildren ? t('sidebar.withChildren', { n: deletingChildren }) : ''
          })}
          confirmLabel={t('projectMenu.delete')}
          onConfirm={() => {
            setDeleting(null)
            props.onDelete(deletingProject.id)
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
      {emptying && (
        <ConfirmDialog
          question={t('trash.confirmEmpty', { n: trashCount })}
          confirmLabel={t('trash.emptyAll')}
          onConfirm={() => {
            setEmptying(false)
            props.onEmptyTrash()
          }}
          onCancel={() => setEmptying(false)}
        />
      )}
      {data.projects.length === 0 && <p className="hint side-empty">{t('sidebar.empty')}</p>}

      <div className="side-heading">
        <h2>{t('sidebar.tags')}</h2>
      </div>
      <ul className="side-list">
        <li className={view.kind === 'tasks' ? 'active' : ''}>
          <button
            type="button"
            className="side-item"
            onClick={() => onView({ kind: 'tasks', done: false })}
          >
            <span className="tag-icon">☐</span>
            {t('sidebar.tasks')}
            <span className={urgent ? 'count urgent' : 'count'}>{openTasks}</span>
          </button>
        </li>
        {counts.map(({ tag, count }) => {
          const style = tagStyle(data.tags, tag)
          return (
            <li key={tag} className={isActive({ kind: 'tag', tag }) ? 'active' : ''}>
              <button
                type="button"
                className="side-item"
                onClick={() => onView({ kind: 'tag', tag })}
              >
                <span className="tag-icon" style={{ color: style.color || undefined }}>
                  {style.icon}
                </span>
                <span className="side-name">{tag}</span>
                <span className={expiring && isSecretTag(tag) ? 'count urgent' : 'count'}>
                  {count}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="side-footer">
        <button
          type="button"
          className="tool"
          title={t('sidebar.import')}
          aria-label={t('sidebar.import')}
          onClick={props.onImport}
        >
          <ImportIcon />
        </button>
        <button
          type="button"
          className={`tool ${view.kind === 'settings' ? 'active' : ''}`}
          title={t('sidebar.settings')}
          aria-label={t('sidebar.settings')}
          onClick={() => onView({ kind: 'settings' })}
        >
          <SettingsIcon />
        </button>
        <button
          type="button"
          className="tool"
          title={t('sidebar.lock')}
          aria-label={t('sidebar.lock')}
          onClick={props.onLock}
        >
          <LockIcon />
        </button>
        <LanguageSwitch />
      </div>
    </nav>
  )
}
