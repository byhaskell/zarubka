import { orderedProjects, projectLabel } from '../../../shared/projects'
import type { Project } from '../../../shared/types'
import { Picker } from './Picker'
import { useTranslation } from 'react-i18next'

type Props = {
  projects: Project[]
  onOpen: (id: string) => void
  onClose: () => void
}

export function QuickSwitch({ projects, onOpen, onClose }: Props): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <Picker
      title={t('quickSwitch.title')}
      placeholder={t('quickSwitch.placeholder')}
      items={orderedProjects(projects).map((p) => ({
        key: p.id,
        label: projectLabel(p, projects)
      }))}
      onPick={onOpen}
      onClose={onClose}
    />
  )
}
