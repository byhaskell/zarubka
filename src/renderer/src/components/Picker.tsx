import { useState } from 'react'
import { Modal } from './Modal'
import { focusOnMount } from '../focusOnMount'
import { useTranslation } from 'react-i18next'

export type PickerItem = { key: string; label: string; level?: number }

type Props = {
  title: string
  placeholder: string
  items: PickerItem[]
  /** Shown instead of the list when there is nothing to pick from at all. */
  empty?: string
  onPick: (key: string) => void
  onClose: () => void
}

/** A filtered list in a dialog: type to narrow it, arrows to move, Enter or a click to pick. */
export function Picker({
  title,
  placeholder,
  items,
  empty,
  onPick,
  onClose
}: Props): React.JSX.Element {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const needle = query.trim().toLowerCase()
  const shown = items.filter((item) => item.label.toLowerCase().includes(needle))
  const current = Math.min(active, shown.length - 1)

  return (
    <Modal title={title} onClose={onClose}>
      <input
        type="search"
        ref={focusOnMount}
        placeholder={placeholder}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setActive((i) => Math.min(i + 1, shown.length - 1))
          if (e.key === 'ArrowUp') setActive((i) => Math.max(i - 1, 0))
          if (e.key === 'Enter' && shown[current]) onPick(shown[current].key)
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') e.preventDefault()
        }}
      />
      <ul className="switch-list">
        {shown.map((item, i) => (
          <li key={item.key}>
            <button
              type="button"
              className={i === current ? 'active' : ''}
              aria-current={i === current}
              data-level={item.level}
              ref={(el) => {
                if (i === current) el?.scrollIntoView({ block: 'nearest' })
              }}
              onClick={() => onPick(item.key)}
            >
              {item.label}
            </button>
          </li>
        ))}
        {shown.length === 0 && (
          <li className="hint">{items.length === 0 && empty ? empty : t('common.nothingFound')}</li>
        )}
      </ul>
    </Modal>
  )
}
