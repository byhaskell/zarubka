import { useEffect, useRef, useState } from 'react'
import { canMove, childrenOf, isSubproject } from '../../../shared/projects'
import type { Project } from '../../../shared/types'
import { useTranslation } from 'react-i18next'

type Props = {
  project: Project
  projects: Project[]
  x: number
  y: number
  onNewSubproject: () => void
  onRename: () => void
  onMove: (targetId: string | null) => void
  onTemplate: () => void
  onPin: () => void
  onExport: () => void
  onHistory: () => void
  onDelete: () => void
  onClose: () => void
}

export function ProjectMenu(props: Props): React.JSX.Element {
  const { t } = useTranslation()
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
          <p className="hint menu-title">{t('projectMenu.moveTitle', { name: project.name })}</p>
          {sub && (
            <button type="button" role="menuitem" onClick={() => props.onMove(null)}>
              {t('projectMenu.topLevel')}
            </button>
          )}
          {targets.map((t) => (
            <button type="button" key={t.id} role="menuitem" onClick={() => props.onMove(t.id)}>
              {t.name}
            </button>
          ))}
          {!sub && targets.length === 0 && (
            <p className="hint menu-title">{t('projectMenu.nowhere')}</p>
          )}
        </>
      ) : (
        <>
          {!sub && !project.template && (
            <button type="button" role="menuitem" onClick={props.onNewSubproject}>
              {t('projectMenu.newSubproject')}
            </button>
          )}
          <button type="button" role="menuitem" onClick={props.onRename}>
            {t('projectMenu.rename')}
          </button>
          {!project.template && (
            <button
              type="button"
              role="menuitem"
              disabled={hasChildren}
              title={hasChildren ? t('projectMenu.cannotNest') : undefined}
              onClick={() => setMoving(true)}
            >
              {t('projectMenu.move')}
            </button>
          )}
          {!sub && !hasChildren && (
            <button type="button" role="menuitem" onClick={props.onTemplate}>
              {project.template ? t('projectMenu.unmakeTemplate') : t('projectMenu.makeTemplate')}
            </button>
          )}
          {!project.template && (
            <button type="button" role="menuitem" onClick={props.onPin}>
              {project.pinned ? t('projectMenu.unpin') : t('projectMenu.pin')}
            </button>
          )}
          <button type="button" role="menuitem" onClick={props.onHistory}>
            {t('projectMenu.history')}
          </button>
          <button type="button" role="menuitem" onClick={props.onExport}>
            {t('projectMenu.export')}
          </button>
          <button type="button" role="menuitem" className="danger" onClick={props.onDelete}>
            {t('projectMenu.delete')}
          </button>
        </>
      )}
    </div>
  )
}
