import { useRef } from 'react'
import { useTranslation } from 'react-i18next'

type Action = 'task' | 'tag' | 'date' | 'secret' | 'link' | 'heading'

type Props = {
  x: number
  y: number
  /** A link takes a single line. */
  canLink: boolean
  onTask: () => void
  onTag: () => void
  onDate: (iso: string) => void
  onSecret: () => void
  onLink: () => void
  onHeading: () => void
}

/** Actions over a selection, each with its syntax in the tooltip, so the syntax need not be learnt first. */
export function SelectionBar(props: Props): React.JSX.Element {
  const { t } = useTranslation()
  const day = useRef<HTMLInputElement & { showPicker: () => void }>(null)
  const action = (name: Action, icon: string, run: () => void, disabled = false) => (
    <button
      type="button"
      className="selection-bar-action"
      aria-label={t(`selectionBar.${name}`)}
      title={t(`selectionBar.${name}Hint`)}
      disabled={disabled}
      // keeps the selection in the editor
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
    >
      <span aria-hidden="true">{icon}</span> {t(`selectionBar.${name}`)}
    </button>
  )
  return (
    <div
      className="selection-bar"
      role="toolbar"
      aria-label={t('selectionBar.label')}
      style={{ left: props.x, top: props.y }}
    >
      {action('task', '☐', props.onTask)}
      {action('tag', '#', props.onTag)}
      {action('date', '📅', () => day.current?.showPicker())}
      <input
        ref={day}
        type="date"
        className="selection-bar-day"
        aria-label={t('selectionBar.day')}
        tabIndex={-1}
        onChange={(e) => e.target.value && props.onDate(e.target.value)}
      />
      {action('secret', '🔑', props.onSecret)}
      {action('link', '[[ ]]', props.onLink, !props.canLink)}
      {action('heading', 'H', props.onHeading)}
    </div>
  )
}
