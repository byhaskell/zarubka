import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { findTagBlocks, findTasks, searchProjects, tagCounts, toggleTask } from '../../shared/tags'
import type { Attachments, LineRef, Project, TrashEntry, VaultData } from '../../shared/types'
import { MAX_RECENT, type SavedView } from '../../shared/types'
import { Editor } from './components/Editor'
import { ExportDialog } from './components/ExportDialog'
import { HistoryDialog } from './components/HistoryDialog'
import { ImportDialog } from './components/ImportDialog'
import { Overview } from './components/Overview'
import { QuickSwitch } from './components/QuickSwitch'
import { ResultsList } from './components/ResultsList'
import { Sidebar } from './components/Sidebar'
import { Settings } from './screens/Settings'
import { Trash } from './screens/Trash'
import { filterRefs, isSecretTag, maskRefs, searchVisible } from '../../shared/secrets'
import { type PasswordIssue, passwordIssues } from '../../shared/passwords'
import { failure } from './failure'
import { ImageTooLarge, toAttachment } from './screenshot'
import type { View } from './view'
import {
  deleteFromTrash,
  moveProject,
  moveToTrash,
  orderedProjects,
  withoutTemplates,
  projectLabel,
  restoreFromTrash
} from '../../shared/projects'
import { useTranslation } from 'react-i18next'
import i18n from './i18n'
import { DraftIcon, ExportIcon, OutlineIcon, PanelIcon, SavedIcon } from './components/icons'
import { Picker } from './components/Picker'
import { restoreVersion } from '../../shared/history'
import { headings } from '../../shared/outline'
import { findLinkedProject, renameWithLinks } from '../../shared/links'
import { byDueDate, daysUntil, localToday, taskDate } from '../../shared/dates'

/** What main asked to show: a project from the tray, or the tasks from a reminder. */
export type OpenRequest = { id: string } | { tasks: true }

type Props = {
  data: VaultData
  update: (fn: (data: VaultData) => VaultData) => void
  flush: () => Promise<void>
  saveError: string | null
  saveStatus: 'saved' | 'draft'
  /** Set when the tray asks to open a project. */
  openRequest: OpenRequest | null
  onLock: () => void
}

// one object for every vault without images, so the editor is not told about a change each render
const NO_ATTACHMENTS: Attachments = {}

/** "3d overdue", "today", "tomorrow" or the date, for an open task that has one. */
function dueLabel(ref: LineRef): React.ReactNode {
  const date = taskDate(ref.text)
  if (!date) return null
  const today = localToday()
  const days = daysUntil(date, today)
  const [tone, text] =
    days < 0
      ? ['overdue', i18n.t('results.overdue', { count: -days })]
      : days === 0
        ? ['today', i18n.t('results.today')]
        : days === 1
          ? ['later', i18n.t('results.tomorrow')]
          : [
              'later',
              new Intl.DateTimeFormat(i18n.language, {
                day: 'numeric',
                month: 'short',
                ...(date.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' })
              }).format(new Date(`${date}T00:00`))
            ]
  return <span className={`due due-${tone}`}>{text}</span>
}

const canReopen = (view: SavedView, projects: Project[]): boolean =>
  view.kind !== 'project' || projects.some((p) => p.id === view.id)

/** What the vault keeps of a view: no jump to a line, no search (its field starts empty), no check. */
function savedView(view: View): SavedView | null {
  if (view.kind === 'project') return { kind: 'project', id: view.id }
  return view.kind === 'search' || view.kind === 'passwords' ? null : view
}

function issueLabel(ref: LineRef): React.ReactNode {
  const { repeats, weak } = ref as PasswordIssue
  const parts = [
    repeats > 1 && i18n.t('passwords.repeated', { n: repeats }),
    weak && i18n.t('passwords.weak')
  ].filter(Boolean)
  return <span className="due due-overdue">{parts.join(' · ')}</span>
}

function nextProjectName(
  projects: Project[],
  base: string = i18n.t('workspace.newProject')
): string {
  const names = new Set(projects.map((p) => p.name))
  let name = base
  for (let n = 2; names.has(name); n++) name = `${base} ${n}`
  return name
}

export function Workspace({
  data,
  update,
  flush,
  saveError,
  saveStatus,
  openRequest,
  onLock
}: Props): React.JSX.Element {
  const { t } = useTranslation()
  const statusText = saveStatus === 'saved' ? t('workspace.saved') : t('workspace.draft')
  const [view, setView] = useState<View>(() => {
    if (openRequest && 'tasks' in openRequest) return { kind: 'tasks', done: false }
    const saved = data.ui?.lastView
    if (!openRequest && saved && canReopen(saved, data.projects)) return saved
    const first = openRequest?.id ?? data.projects[0]?.id
    return first && data.projects.some((p) => p.id === first)
      ? { kind: 'project', id: first }
      : { kind: 'tasks', done: false }
  })
  const toSave = savedView(view)
  const toSaveKey = toSave && JSON.stringify(toSave)
  const savedKey = JSON.stringify(data.ui?.lastView)
  useEffect(() => {
    if (!toSaveKey || toSaveKey === savedKey) return
    update((d) => ({ ...d, ui: { ...d.ui, lastView: JSON.parse(toSaveKey) } }))
  }, [toSaveKey, savedKey, update])
  const openId = view.kind === 'project' ? view.id : null
  const lastOpened = data.ui?.recent?.[0]
  useEffect(() => {
    if (!openId || openId === lastOpened) return
    update((d) => {
      const recent = [openId, ...(d.ui?.recent ?? []).filter((id) => id !== openId)]
      return { ...d, ui: { ...d.ui, recent: recent.slice(0, MAX_RECENT) } }
    })
  }, [openId, lastOpened, update])
  const [handledRequest, setHandledRequest] = useState(openRequest)
  if (openRequest !== handledRequest) {
    setHandledRequest(openRequest)
    if (openRequest && 'tasks' in openRequest) setView({ kind: 'tasks', done: false })
    else if (openRequest && data.projects.some((p) => p.id === openRequest.id))
      setView({ kind: 'project', id: openRequest.id })
  }
  const deferredProjects = useDeferredValue(data.projects)
  const tagNames = useMemo(
    () => tagCounts(deferredProjects, data.tags).map((t) => t.tag),
    [deferredProjects, data.tags]
  )
  const linkLabels = useMemo(
    () => orderedProjects(deferredProjects).map((p) => projectLabel(p, deferredProjects)),
    [deferredProjects]
  )
  const [imageError, setImageError] = useState<unknown>(null)
  const [dialog, setDialog] = useState<
    | { kind: 'import' }
    | { kind: 'export'; projectId?: string }
    | { kind: 'switch' }
    | { kind: 'outline' }
    | { kind: 'history'; projectId: string }
    | null
  >(null)
  const projectOpen = view.kind === 'project'
  const dialogOpen = dialog !== null
  const searchField = useRef<HTMLInputElement>(null)

  useEffect(() => {
    // KeyK, not 'k': works with the Ukrainian layout too
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.metaKey || e.ctrlKey)) return
      if (e.code === 'KeyF' && e.shiftKey) {
        if (dialogOpen) return
        e.preventDefault()
        searchField.current?.focus()
        searchField.current?.select()
        return
      }
      const next =
        e.code === 'KeyK'
          ? { kind: 'switch' as const }
          : e.code === 'KeyO' && e.shiftKey && projectOpen
            ? { kind: 'outline' as const }
            : null
      if (!next) return
      e.preventDefault()
      // never replace an open dialog: it may hold a typed password
      setDialog((current) => current ?? next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [projectOpen, dialogOpen])

  const show = (next: View): void => {
    flush().catch(() => {})
    setView(next)
  }

  const setProject = (id: string, change: (p: Project) => Partial<Project>): void =>
    update((d) => ({
      ...d,
      projects: d.projects.map((p) =>
        p.id === id ? { ...p, ...change(p), updatedAt: new Date().toISOString() } : p
      )
    }))

  const editLine = (ref: LineRef, fn: (line: string) => string): void =>
    setProject(ref.projectId, (p) => {
      const lines = p.content.split('\n')
      lines[ref.line] = fn(lines[ref.line])
      return { content: lines.join('\n') }
    })

  const emptyTrash = (): void => update((d) => ({ ...d, trash: [] }))
  const storeCursor = (id: string, pos: number): void =>
    update((d) => {
      // positions of projects deleted since are dropped on the way
      const kept = Object.entries(d.ui?.cursors ?? {}).filter(([key]) =>
        d.projects.some((p) => p.id === key)
      )
      return { ...d, ui: { ...d.ui, cursors: { ...Object.fromEntries(kept), [id]: pos } } }
    })
  const createProject = (parentId?: string, templateId?: string): string => {
    const now = new Date().toISOString()
    const template = data.projects.find((p) => p.id === templateId)
    const project: Project = {
      id: crypto.randomUUID(),
      name: nextProjectName(data.projects, template?.name),
      content: template?.content ?? '',
      createdAt: now,
      updatedAt: now,
      ...(parentId ? { parentId } : {})
    }
    update((d) => ({ ...d, projects: [...d.projects, project] }))
    show({ kind: 'project', id: project.id })
    return project.id
  }

  const storeImage = async (file: File): Promise<string | null> => {
    try {
      const { id, base64 } = await toAttachment(file)
      update((d) => ({ ...d, attachments: { ...d.attachments, [id]: base64 } }))
      setImageError(null)
      return id
    } catch (err) {
      setImageError(err)
      return null
    }
  }

  const openRef = (ref: LineRef): void =>
    show({ kind: 'project', id: ref.projectId, line: ref.line, nonce: Date.now() })

  const project = view.kind === 'project' ? data.projects.find((p) => p.id === view.id) : undefined
  const outline = project ? headings(project.content) : []
  const overviewHidden = data.ui?.overviewHidden === true
  const historyProject =
    dialog?.kind === 'history' ? data.projects.find((p) => p.id === dialog.projectId) : undefined
  const working = withoutTemplates(data.projects)
  const filter = (refs: LineRef[], query: string): LineRef[] =>
    filterRefs(refs, data.projects, query)

  return (
    <div className="workspace">
      <Sidebar
        data={data}
        view={view}
        onView={show}
        onCreate={createProject}
        onRename={(id, name) =>
          update((d) => ({
            ...d,
            projects: renameWithLinks(d.projects, id, name, new Date().toISOString())
          }))
        }
        onDelete={(id) => {
          const open = view.kind === 'project' && data.projects.find((p) => p.id === view.id)
          update((d) => moveToTrash(d, id, new Date().toISOString()))
          if (open && (open.id === id || open.parentId === id))
            setView({ kind: 'tasks', done: false })
        }}
        onMove={(id, target) => update((d) => moveProject(d, id, target))}
        onTemplate={(id, template) => setProject(id, () => ({ template: template || undefined }))}
        onEmptyTrash={emptyTrash}
        onPin={(id, pinned) => setProject(id, () => ({ pinned: pinned || undefined }))}
        onExport={(id) => setDialog({ kind: 'export', projectId: id })}
        onHistory={(id) => setDialog({ kind: 'history', projectId: id })}
        onImport={() => setDialog({ kind: 'import' })}
        onLock={onLock}
        searchField={searchField}
      />
      <div className="pane">
        {saveError && (
          <div className="save-error" role="alert">
            {t('workspace.saveError', { error: saveError })}
          </div>
        )}
        {imageError != null && (
          <div className="save-error" role="alert">
            {imageError instanceof ImageTooLarge
              ? t('workspace.imageTooLarge')
              : failure(imageError)}
          </div>
        )}
        {view.kind === 'project' && project && (
          <div className="project-row">
            <section className="project">
              <header className="pane-header">
                <h1>{project.name}</h1>
                <span className={`save-status ${saveStatus}`} aria-live="polite" title={statusText}>
                  {saveStatus === 'saved' ? <SavedIcon /> : <DraftIcon />}
                  <span className="visually-hidden">{statusText}</span>
                </span>
                {outline.length > 0 && (
                  <button
                    type="button"
                    className="header-tool"
                    title={t('outline.title')}
                    aria-label={t('outline.title')}
                    onClick={() => setDialog({ kind: 'outline' })}
                  >
                    <OutlineIcon />
                  </button>
                )}
                <button
                  type="button"
                  className="header-tool"
                  title={t('workspace.export')}
                  aria-label={t('workspace.export')}
                  onClick={() => setDialog({ kind: 'export', projectId: project.id })}
                >
                  <ExportIcon />
                </button>
                <button
                  type="button"
                  className="header-tool overview-tool"
                  title={overviewHidden ? t('overview.show') : t('overview.hide')}
                  aria-label={t('overview.title')}
                  aria-pressed={!overviewHidden}
                  onClick={() =>
                    update((d) => ({
                      ...d,
                      ui: { ...d.ui, overviewHidden: overviewHidden ? undefined : true }
                    }))
                  }
                >
                  <PanelIcon />
                </button>
              </header>
              <Editor
                key={project.id}
                content={project.content}
                line={view.line}
                nonce={view.nonce}
                styles={data.tags}
                tags={tagNames}
                markdown={data.settings.markdownHighlight !== false}
                attachments={data.attachments ?? NO_ATTACHMENTS}
                onImage={storeImage}
                onChange={(content) => setProject(project.id, () => ({ content }))}
                cursor={data.ui?.cursors?.[project.id]}
                onCursor={(pos) => storeCursor(project.id, pos)}
                links={linkLabels}
                linkExists={(name) => findLinkedProject(data.projects, name) !== undefined}
                onOpenLink={(name) => {
                  // the editor offers to open only links that exist
                  const target = findLinkedProject(data.projects, name) as Project
                  show({ kind: 'project', id: target.id })
                }}
              />
            </section>
            {!overviewHidden && (
              <Overview
                project={deferredProjects.find((p) => p.id === project.id) ?? project}
                projects={deferredProjects}
                onOpen={(id, line) =>
                  show(
                    line === null
                      ? { kind: 'project', id }
                      : { kind: 'project', id, line, nonce: Date.now() }
                  )
                }
              />
            )}
          </div>
        )}
        {view.kind === 'tasks' && (
          <ResultsList
            key="tasks"
            filter={filter}
            title={t('workspace.tasks')}
            refs={maskRefs(
              view.done ? findTasks(working, true) : byDueDate(findTasks(working, false)),
              data.projects
            )}
            aside={view.done ? undefined : dueLabel}
            empty={view.done ? t('workspace.noDoneTasks') : t('workspace.noOpenTasks')}
            onOpen={openRef}
            onToggleTask={(ref) => editLine(ref, toggleTask)}
          >
            <div className="segmented">
              <button
                type="button"
                className={view.done ? '' : 'active'}
                onClick={() => setView({ kind: 'tasks', done: false })}
              >
                {t('workspace.open')}
              </button>
              <button
                type="button"
                className={view.done ? 'active' : ''}
                onClick={() => setView({ kind: 'tasks', done: true })}
              >
                {t('workspace.done')}
              </button>
            </div>
          </ResultsList>
        )}
        {view.kind === 'tag' && (
          <ResultsList
            // a new tag starts with an empty filter
            key={`tag:${view.tag}`}
            filter={filter}
            title={`#${view.tag}`}
            refs={maskRefs(findTagBlocks(working, view.tag), data.projects)}
            empty={t('workspace.noTagLines', { tag: view.tag })}
            onOpen={openRef}
            // a date in a block's tag line is when it is due, e.g. when a secret expires
            aside={dueLabel}
          >
            {isSecretTag(view.tag) && (
              <button type="button" onClick={() => show({ kind: 'passwords' })}>
                {t('passwords.check')}
              </button>
            )}
          </ResultsList>
        )}
        {view.kind === 'passwords' && (
          <ResultsList
            title={t('passwords.title')}
            refs={maskRefs(passwordIssues(working), data.projects)}
            empty={t('passwords.none')}
            onOpen={openRef}
            aside={issueLabel}
          />
        )}
        {view.kind === 'search' && (
          <ResultsList
            title={t('workspace.search', { query: view.query })}
            refs={maskRefs(
              searchVisible(searchProjects(working, view.query), data.projects, view.query),
              data.projects
            )}
            highlight={view.query}
            empty={t('workspace.nothingFound')}
            onOpen={openRef}
          />
        )}
        {view.kind === 'trash' && (
          <Trash
            // the sidebar offers the trash view only while the trash has entries
            trash={data.trash as TrashEntry[]}
            onRestore={(id) => update((d) => restoreFromTrash(d, id))}
            onDeleteForever={(id) => update((d) => deleteFromTrash(d, id))}
            onEmptyTrash={emptyTrash}
          />
        )}
        {view.kind === 'settings' && (
          <Settings data={data} update={update} onBackup={() => setDialog({ kind: 'export' })} />
        )}
      </div>
      {dialog?.kind === 'switch' && (
        <QuickSwitch
          projects={data.projects}
          recent={(data.ui?.recent ?? []).filter((id) => id !== openId)}
          onOpen={(id) => {
            setDialog(null)
            show({ kind: 'project', id })
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'outline' && project && (
        <Picker
          title={t('outline.title')}
          placeholder={t('outline.placeholder')}
          items={outline.map((h) => ({ key: String(h.line), label: h.text, level: h.level }))}
          empty={t('outline.empty')}
          onPick={(line) => {
            setDialog(null)
            show({ kind: 'project', id: project.id, line: Number(line), nonce: Date.now() })
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {historyProject && (
        <HistoryDialog
          project={historyProject}
          snapshots={data.history?.[historyProject.id] ?? []}
          onRestore={(content) => {
            setDialog(null)
            update((d) => restoreVersion(d, historyProject.id, content, new Date()))
            show({ kind: 'project', id: historyProject.id })
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'import' && (
        <ImportDialog update={update} flush={flush} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'export' && (
        <ExportDialog
          data={data}
          project={data.projects.find((p) => p.id === dialog.projectId)}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  )
}
