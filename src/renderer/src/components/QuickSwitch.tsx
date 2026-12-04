import { useState } from 'react'
import { orderedProjects, projectLabel } from '../../../shared/projects'
import type { Project } from '../../../shared/types'
import { Modal } from './Modal'
import { focusOnMount } from '../focusOnMount'
import { useTranslation } from 'react-i18next'

type Props = {
  projects: Project[]
  onOpen: (id: string) => void
  onClose: () => void
}

export function QuickSwitch({ projects, onOpen, onClose }: Props): React.JSX.Element {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const needle = query.trim().toLowerCase()
  const items = orderedProjects(projects)
    .map((p) => ({ id: p.id, label: projectLabel(p, projects) }))
    .filter((item) => item.label.toLowerCase().includes(needle))
  const current = Math.min(active, items.length - 1)

  return (
    <Modal title={t('quickSwitch.title')} onClose={onClose}>
      <input
        type="search"
        ref={focusOnMount}
        placeholder={t('quickSwitch.placeholder')}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setActive((i) => Math.min(i + 1, items.length - 1))
          if (e.key === 'ArrowUp') setActive((i) => Math.max(i - 1, 0))
          if (e.key === 'Enter' && items[current]) onOpen(items[current].id)
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') e.preventDefault()
        }}
      />
      <ul className="switch-list">
        {items.map((item, i) => (
          <li key={item.id}>
            <button
              type="button"
              className={i === current ? 'active' : ''}
              aria-current={i === current}
              ref={(el) => {
                if (i === current) el?.scrollIntoView({ block: 'nearest' })
              }}
              onClick={() => onOpen(item.id)}
            >
              {item.label}
            </button>
          </li>
        ))}
        {items.length === 0 && <li className="hint">{t('common.nothingFound')}</li>}
      </ul>
    </Modal>
  )
}
