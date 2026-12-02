import { useEffect, useRef, useState } from 'react'
import { canMove, childrenOf, isSubproject } from '../../../shared/projects'
import type { Project } from '../../../shared/types'

type Props = {
  project: Project
  projects: Project[]
  x: number
  y: number
  onNewSubproject: () => void
  onRename: () => void
  onMove: (targetId: string | null) => void
  onExport: () => void
  onDelete: () => void
  onClose: () => void
}

export function ProjectMenu(props: Props): React.JSX.Element {
  const { project, projects, onClose } = props
  const ref = useRef<HTMLDivElement>(null)
  const [moving, setMoving] = useState(false)
  const sub = isSubproject(project, projects)
  const hasChildren = childrenOf(projects, project.id).length > 0
  const targets = projects.filter(
    (p) =>
      p.id !== project.parentId && !isSubproject(p, projects) && canMove(projects, project.id, p.id)
  )

  useEffect(() => {
    const outside = (e: MouseEvent): void => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    const onEscapeKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    // the click that opened the menu is still bubbling; listen from the next event on
    const timer = window.setTimeout(() => document.addEventListener('mousedown', outside))
    document.addEventListener('keydown', onEscapeKey)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('keydown', onEscapeKey)
    }
  }, [onClose])

  return (
    <div
      ref={ref}
      className="gutter-menu project-menu"
      role="menu"
      style={{ left: props.x, top: Math.min(props.y, window.innerHeight - 280) }}
    >
      {moving ? (
        <>
          <p className="hint menu-title">Перемістити «{project.name}» в…</p>
          {sub && (
            <button type="button" role="menuitem" onClick={() => props.onMove(null)}>
              На верхній рівень
            </button>
          )}
          {targets.map((t) => (
            <button type="button" key={t.id} role="menuitem" onClick={() => props.onMove(t.id)}>
              {t.name}
            </button>
          ))}
          {!sub && targets.length === 0 && (
            <p className="hint menu-title">Немає куди перемістити</p>
          )}
        </>
      ) : (
        <>
          {!sub && (
            <button type="button" role="menuitem" onClick={props.onNewSubproject}>
              Новий субпроєкт
            </button>
          )}
          <button type="button" role="menuitem" onClick={props.onRename}>
            Перейменувати
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={hasChildren}
            title={hasChildren ? 'Проєкт із субпроєктами не можна вкласти в інший' : undefined}
            onClick={() => setMoving(true)}
          >
            Перемістити в…
          </button>
          <button type="button" role="menuitem" onClick={props.onExport}>
            Експорт…
          </button>
          <button type="button" role="menuitem" className="danger" onClick={props.onDelete}>
            Видалити
          </button>
        </>
      )}
    </div>
  )
}
