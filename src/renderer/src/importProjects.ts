import { withImported } from '../../shared/projects'
import type { ProjectText, VaultData } from '../../shared/types'
import i18n from './i18n'

/** Returns how many files were imported (0 when the dialog was cancelled). */
export async function importTextFilesInto(
  apply: (fn: (data: VaultData) => VaultData) => void,
  pick = (): Promise<{ projects: ProjectText[]; count: number }> => window.zarubka.importTextFiles()
): Promise<number> {
  const { projects, count } = await pick()
  if (count > 0) apply((d) => withImported(d, projects, {}, i18n.t('import.suffix')))
  return count
}
