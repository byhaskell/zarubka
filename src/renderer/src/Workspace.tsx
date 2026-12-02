import { useDeferredValue, useMemo, useState } from 'react'
import { findTagBlocks, findTasks, searchProjects, tagCounts, toggleTask } from '../../shared/tags'
import type { LineRef, Project, VaultData } from '../../shared/types'
import { Editor } from './components/Editor'
import { ExportDialog } from './components/ExportDialog'
import { ImportDialog } from './components/ImportDialog'
import { ResultsList } from './components/ResultsList'
import { Sidebar } from './components/Sidebar'
import { Settings } from './screens/Settings'
import type { View } from './view'

type Props = {
  data: VaultData
  update: (fn: (data: VaultData) => VaultData) => void
  flush: () => Promise<void>
  saveError: string | null
  onLock: () => void
}

function nextProjectName(projects: Project[]): string {
  const names = new Set(projects.map((p) => p.name))
  let name = 'Новий проєкт'
  for (let n = 2; names.has(name); n++) name = `Новий проєкт ${n}`
  return name
}

export function Workspace({ data, update, flush, saveError, onLock }: Props): React.JSX.Element {
  const [view, setView] = useState<View>(() =>
    data.projects[0] ? { kind: 'project', id: data.projects[0].id } : { kind: 'tasks', done: false }
  )
  const deferredProjects = useDeferredValue(data.projects)
  const tagNames = useMemo(
    () => tagCounts(deferredProjects, data.tags).map((t) => t.tag),
    [deferredProjects, data.tags]
  )
  const [dialog, setDialog] = useState<
    { kind: 'import' } | { kind: 'export'; projectId?: string } | null
  >(null)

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

  const createProject = (): void => {
    const now = new Date().toISOString()
    const project: Project = {
      id: crypto.randomUUID(),
      name: nextProjectName(data.projects),
      content: '',
      createdAt: now,
      updatedAt: now
    }
    update((d) => ({ ...d, projects: [...d.projects, project] }))
    show({ kind: 'project', id: project.id })
  }

  const openRef = (ref: LineRef): void =>
    show({ kind: 'project', id: ref.projectId, line: ref.line, nonce: Date.now() })

  const project = view.kind === 'project' ? data.projects.find((p) => p.id === view.id) : undefined

  return (
    <div className="workspace">
      <Sidebar
        data={data}
        view={view}
        onView={show}
        onCreate={createProject}
        onRename={(id, name) => setProject(id, () => ({ name }))}
        onDelete={(id) => {
          update((d) => ({ ...d, projects: d.projects.filter((p) => p.id !== id) }))
          if (view.kind === 'project' && view.id === id) setView({ kind: 'tasks', done: false })
        }}
        onImport={() => setDialog({ kind: 'import' })}
        onLock={onLock}
      />
      <div className="pane">
        {saveError && (
          <div className="save-error" role="alert">
            Не вдалося зберегти зміни: {saveError}. Текст лишається у вікні, програма повторить
            спробу при наступній зміні. Не закривайте програму, поки це повідомлення не зникне.
          </div>
        )}
        {view.kind === 'project' && project && (
          <section className="project">
            <header className="pane-header">
              <h1>{project.name}</h1>
              <button onClick={() => setDialog({ kind: 'export', projectId: project.id })}>
                Експорт…
              </button>
            </header>
            <Editor
              key={project.id}
              content={project.content}
              line={view.kind === 'project' ? view.line : undefined}
              nonce={view.kind === 'project' ? view.nonce : undefined}
              styles={data.tags}
              tags={tagNames}
              onChange={(content) => setProject(project.id, () => ({ content }))}
            />
          </section>
        )}
        {view.kind === 'tasks' && (
          <ResultsList
            title="Задачі"
            refs={findTasks(data.projects, view.done)}
            empty={
              view.done
                ? 'Виконаних задач ще немає.'
                : 'Невиконаних задач немає. Задача — рядок, що починається з «- [ ]».'
            }
            onOpen={openRef}
            onToggleTask={(ref) => editLine(ref, toggleTask)}
          >
            <div className="segmented">
              <button
                className={view.done ? '' : 'active'}
                onClick={() => setView({ kind: 'tasks', done: false })}
              >
                Невиконані
              </button>
              <button
                className={view.done ? 'active' : ''}
                onClick={() => setView({ kind: 'tasks', done: true })}
              >
                Виконані
              </button>
            </div>
          </ResultsList>
        )}
        {view.kind === 'tag' && (
          <ResultsList
            title={`#${view.tag}`}
            refs={findTagBlocks(data.projects, view.tag)}
            empty={`Рядків з тегом #${view.tag} поки немає.`}
            onOpen={openRef}
          />
        )}
        {view.kind === 'search' && (
          <ResultsList
            title={`Пошук: ${view.query}`}
            refs={searchProjects(data.projects, view.query)}
            empty="Нічого не знайдено."
            onOpen={openRef}
          />
        )}
        {view.kind === 'settings' && (
          <Settings data={data} update={update} onBackup={() => setDialog({ kind: 'export' })} />
        )}
      </div>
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
