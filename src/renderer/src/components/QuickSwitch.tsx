import { orderedProjects, projectLabel } from '../../../shared/projects'
import type { Project } from '../../../shared/types'
import { Picker } from './Picker'
import { useTranslation } from 'react-i18next'

type Props = {
  projects: Project[]
  /** Recently opened project ids, the latest first; listed before the rest. */
  recent: string[]
  onOpen: (id: string) => void
  onClose: () => void
}

const byRecent = (projects: Project[], recent: string[]): Project[] => {
  const rank = (p: Project): number => {
    const i = recent.indexOf(p.id)
    return i === -1 ? recent.length : i
  }
  // a stable sort keeps the rest in the sidebar order
  return projects.toSorted((a, b) => rank(a) - rank(b))
}

export function QuickSwitch({ projects, recent, onOpen, onClose }: Props): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <Picker
      title={t('quickSwitch.title')}
      placeholder={t('quickSwitch.placeholder')}
      items={byRecent(orderedProjects(projects), recent).map((p) => ({
        key: p.id,
        label: projectLabel(p, projects)
      }))}
      onPick={onOpen}
      onClose={onClose}
    />
  )
}
